import './App.css'
import "./lib/local-db.ts"
import {generateId} from "./lib/random.ts"

import type { Product, Transaction, LineItem } from "./lib/local-db.ts"
import { useState, useEffect } from "react"
import { addProduct, getProductById, getAllProducts, updateProduct, deleteProduct, addLineItems, getLineItemsByTransactionId, updateLineItem, deleteLineItem, addTransaction, getTransactionById, getAllTransactions, updateTransaction, deleteTransaction, addDiscount, getDiscountById, getAllDiscounts, updateDiscount, deleteDiscount, getSettings, updateSettings, initializeSettings, deleteSettings } from "./lib/local-db.ts"

type CartMap = Record<string, LineItem>

export default function App() {

  // This is BARE MINIMUM MODE! This is just a testing area for the local-db.ts functions. It is not a real POS interface. All of the UI is just for testing purposes. The real POS interface will be built later.
  // Recommendation: this way of loading products, line items and transactions is naive at best
  // limit the transaction loads to N=5 or add pagination
  // as for the line items, it's already well optimized in the IndexedDB side so the hard part's done
  
  const [cart, setCart] = useState<CartMap>({})
  const [products, setProducts] = useState<Product[]>([])
  const [transactions, setTransactions] = useState<Transaction[]>([])
  const [lineItemMap, setLineItemMap] = useState<Record<string, LineItem[]>>({})
  const [currentTransaction, setCurrentTransaction] = useState<Transaction | null>(null)

  const loadProducts = async () => {
    const products = await getAllProducts()
    setProducts(products)
  }

  const loadTransactions = async () => {
    const transactions = await getAllTransactions()
    setTransactions(transactions)
    const lineItemMap: Record<string, LineItem[]> = {}

    for (const transaction of transactions) {
      getLineItemsByTransactionId(transaction.id).then(lineItems => {
        lineItemMap[transaction.id] = lineItems
        setLineItemMap({ ...lineItemMap })
      })
    }
  }

  useEffect(() => {
    loadProducts()
    loadTransactions()
  }, [])


  function handleAddProduct() {

    let id = prompt("id")
    let name = prompt("name")
    let price = parseFloat(prompt("price") || "0")
    let tags = prompt("tags (comma-separated)")?.split(",").map(tag => tag.trim()) || []
    let category = prompt("category")
    let sku = prompt("sku")

    let product = { id, name, price, tags, category, sku, active: true } as Product

    addProduct(product)
    loadProducts()
    
  }

  async function handleAddToCart() {
    let transactionId = currentTransaction?.id

    if (!transactionId) {
      transactionId = autoCreateTransaction()
    }

    let id = prompt("id")

    if (id) {
      let product = await getProductById(id)

      if (product) {
        alert(`Found ${product.name}`)
        const lineItem = ({
          id: generateId(),
          transactionId,
          productId: product.id,
          quantity: 1,
          unitPriceAtSale: product.price,
          discountsApplied: [],
          lineTotal: product.price,
        } as unknown) as LineItem

        if (product.id in cart) {
          const existingLineItem = cart[product.id]
          const updatedLineItem = { ...existingLineItem, quantity: existingLineItem.quantity + 1, lineTotal: (existingLineItem.quantity + 1) * existingLineItem.unitPriceAtSale }
          setCart(cart => ({ ...cart, [product.id]: updatedLineItem }))
        } else {
          setCart(cart => ({ ...cart, [product.id]: lineItem }))
        }
      }
    }
  }

  function autoCreateTransaction(): string {
    const transactionId = generateId()
    const transaction: Transaction = {
      id: transactionId,
      timestamp: new Date().toISOString(),
      status: "pending",
      cartDiscountsApplied: [],
      subtotal: 0,
      discountTotal: 0,
      tax: 0,
      total: 0,
      employeeId: undefined,
    }
    setCurrentTransaction(transaction)
    return transactionId
  }

  function handleTransaction() {
    if (currentTransaction) {
      
      const subtotal = Object.values(cart).reduce((sum, item) => sum + item.lineTotal, 0)
      
      const transactionToSave: Transaction = { ...currentTransaction, subtotal, total: subtotal, status: "completed" }

      addLineItems(Object.values(cart))

      addTransaction(transactionToSave)
      setCurrentTransaction(null)
      setCart({})
      loadTransactions()
    }
  }

  return (
    <div className="TheTestingArea">
      <div className="transactions">
        <b>Transactions</b>
        {transactions.map(transaction => (
          <div key={transaction.id} className="transactionItem">
            <span>{transaction.id}</span>
            <span>{transaction.timestamp}</span>
            <span>{transaction.status}</span>
            <ul>
              {lineItemMap[transaction.id]?.map(lineItem => (
                <li key={lineItem.id}>
                  <span>{lineItem.productId}</span>
                  <span>{lineItem.quantity}</span>
                  <span>${lineItem.lineTotal.toFixed(2)}</span>
                </li>
              ))}
            </ul>
          </div>
        ))}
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
            <span>${((lineItem as any).unitPriceAtSale ?? 0).toFixed(2)}</span>
            <span>{(lineItem as any).quantity ?? 1}</span>
            <span>${(lineItem as any).lineTotal ?? 0.00}</span>
          </div>
        ))}

      </div>


      <div className="buttons">
        <button onClick={handleAddProduct}>Add Product</button>
        <button onClick={handleAddToCart}>Add to Cart</button>
        <button onClick={handleTransaction}>Commit Transaction</button>
      </div>
    </div>
  )
}