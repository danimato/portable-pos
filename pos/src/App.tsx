import './App.css'
import "./lib/local-db.ts"
import type { Product, Transaction, LineItem } from "./lib/local-db.ts"
import { useState, useEffect } from "react"
import { addProduct, getProductById, getAllProducts, updateProduct, deleteProduct, addLineItem, getLineItemsByTransactionId, updateLineItem, deleteLineItem, addTransaction, getTransactionById, getAllTransactions, updateTransaction, deleteTransaction, addDiscount, getDiscountById, getAllDiscounts, updateDiscount, deleteDiscount, getSettings, updateSettings, initializeSettings, deleteSettings } from "./lib/local-db.ts"

type CartMap = Record<string, LineItem>

export default function App() {

  // This is BARE MINIMUM MODE! This is just a testing area for the local-db.ts functions. It is not a real POS interface. All of the UI is just for testing purposes. The real POS interface will be built later.
  
  const [cart, setCart] = useState<CartMap>({})
  const [products, setProducts] = useState<Product[]>([])

  const loadProducts = async () => {
    const products = await getAllProducts()
    setProducts(products)
  }

  useEffect(() => {
    loadProducts()
  }, [])


  function handleAddProduct() {

    let id = prompt("id")
    let name = prompt("name")
    let price = parseFloat(prompt("price") || "0")
    let tags = prompt("tags (comma-separated)")?.split(",").map(tag => tag.trim()) || []
    let category = prompt("category")
    let sku = prompt("sku")

    let product = { id, name, price, tags, category, sku } as Product

    addProduct(product)
    loadProducts()
  }

  async function handleAddToCart() {
    let id = prompt("id")
    if (id) {
      let product = await getProductById(id)

      if (product) {
        alert(`Found ${product.name}`)
        const lineItem = ({ productId: product.id, quantity: 1, price: product.price } as unknown) as LineItem
        
        if (product.id in cart) {
          const existingLineItem = cart[product.id]
          const updatedLineItem = { ...existingLineItem, quantity: existingLineItem.quantity + 1 }
          setCart(cart => ({ ...cart, [product.id]: updatedLineItem }))
        } else {
          setCart(cart => ({ ...cart, [product.id]: lineItem }))
        }
        
      }
    }
  }

  return (
    <div className="TheTestingArea">
      <div className="transactions">
        <b>Transactions</b>
      </div>


      <div className="products">
        <b>Products</b>

        {products.map(product => (
          <div key={product.id} className="productItem">
            <span>{product.name}</span>
            <span>${product.price.toFixed(2)}</span>
          </div>
        ))}

      </div>


      <div className="currentCart">
        <b>Your Cart</b>

        {Object.entries(cart).map(([id, lineItem]) => (
          <div key={id} className="cartItem">
            <span>{(lineItem as any).productName ?? id}</span>
            <span>${((lineItem as any).price ?? 0).toFixed(2)}</span>
            <span>{(lineItem as any).quantity ?? 1}</span>
          </div>
        ))}

      </div>


      <div className="buttons">
        <button onClick={handleAddProduct}>Add Product</button>
        <button onClick={handleAddToCart}>Add to Cart</button>
      </div>
    </div>
  )
}