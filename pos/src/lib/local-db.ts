// interfaces

interface Product {
  id: string
  name: string
  price: number
  tags: string[]
  category?: string
  sku: string | null
  active: boolean
}

type MatchType = "sku" | "tag" | "category" | "all_items" | "min_cart_total"

interface MatchCondition {
  matchType: MatchType
  matchValue: string | string[]
  minQuantity?: number
}

interface Discount {
  id: string
  name: string
  active: boolean
  startDate?: string
  endDate?: string
  priority: number
  match: MatchCondition
  effectType: "percentage" | "fixed_amount" | "tiered_bundle"
  effectValue?: number 
}

interface LineItem {
  id: string
  transactionId: string
  productId: string
  quantity: number
  unitPriceAtSale: number
  discountsApplied: {
    discountId: string
    amountOff: number
  }[]
  lineTotal: number
}

interface Transaction {
  id: string
  timestamp: string
  status: "pending" | "completed" | "voided" | "refunded"
  cartDiscountsApplied: {
    discountId: string
    amountOff: number
  }[]
  subtotal: number
  discountTotal: number
  tax: number
  total: number
  employeeId?: string | null
}

interface Settings {
  id: "app-settings"
  taxRate: number
  currency: string
  receiptHeader?: string
}

// setups and ceremonies

if (!window.indexedDB) {
    alert("Sorry! Your browser does not support IndexedDB")
}

const dbName = "pos-data"
const version = 1

let openRequest = indexedDB.open(dbName, version)

openRequest.onupgradeneeded = function (event: IDBVersionChangeEvent) {
    const db = (event.target as IDBOpenDBRequest | null)?.result
    const tx = (event.target as IDBOpenDBRequest).transaction
    if (db && tx) {
        switch (event.oldVersion) {
            case 0:
                db.createObjectStore("transactions", { keyPath: "id" })
                db.createObjectStore("products", { keyPath: "id" })
                db.createObjectStore("discounts", { keyPath: "id" })
                db.createObjectStore("settings", { keyPath: "id" })
                db.createObjectStore("priceTiers", { keyPath: "id" })
                db.createObjectStore("lineItems", { keyPath: "id" })
            // falls through
            case 1:
                const products = tx.objectStore("products")
                products.createIndex("tags", "tags", { unique: false, multiEntry: true })
                products.createIndex("category", "category", { unique: false })
                products.createIndex("sku", "sku", { unique: true })

                const discounts = tx.objectStore("discounts")
                discounts.createIndex("active", "active", { unique: false })
                discounts.createIndex("matchType", "match.matchType", { unique: false })

                const transactions = tx.objectStore("transactions")
                transactions.createIndex("timestamp", "timestamp", { unique: false })
                transactions.createIndex("status", "status", { unique: false })

                const priceTiers = tx.objectStore("priceTiers")
                priceTiers.createIndex("discountId", "discountId", { unique: false })

                const lineItems = tx.objectStore("lineItems")
                lineItems.createIndex("transactionId", "transactionId", { unique: false })
                lineItems.createIndex("productId", "productId", { unique: false })

                break
            default:
                console.warn("Unknown old version:", event.oldVersion)
                break
        }
    }
}

const dbReady: Promise<IDBDatabase> = new Promise((resolve, reject) => {
    openRequest.onerror = function (event) {
        const err = (event.target as IDBOpenDBRequest).error
        console.error("Error opening IndexedDB:", err)
        reject(err ?? new Error("Unknown IndexedDB open error"))
    }

    openRequest.onsuccess = function (event) {
        const db = (event.target as IDBOpenDBRequest).result
        console.log("IndexedDB opened successfully:", db)
        db.onversionchange = function () {
            db.close()
            alert("Database is outdated, please reload the page.")
        }
        resolve(db)
    }

    openRequest.onblocked = function () {
        console.warn("DB upgrade blocked. Please close other tabs using this app")
    }
})

// product operations

async function addProduct(product: Product): Promise<void> {
    const db = await dbReady

    return new Promise((resolve, reject) => {

        const transaction = db.transaction(["products"], "readwrite")
        const objectStore = transaction.objectStore("products")
        const request = objectStore.add(product)
        request.onsuccess = () => resolve()
        request.onerror = () => reject(new Error("Error adding product"))

    })
}

async function getProductById(id: string): Promise<Product | undefined> {
    const db = await dbReady

    return new Promise((resolve, reject) => {

        const transaction = db.transaction(["products"], "readonly")
        const objectStore = transaction.objectStore("products")
        const request = objectStore.get(id)
        request.onsuccess = () => resolve(request.result as Product | undefined)
        request.onerror = () => reject(new Error("Error fetching product by ID"))

    })
}

async function getAllProducts(): Promise<Product[]> {
    const db = await dbReady

    return new Promise((resolve, reject) => {

        const transaction = db.transaction(["products"], "readonly")
        const objectStore = transaction.objectStore("products")
        const request = objectStore.getAll()
        request.onsuccess = () => resolve(request.result as Product[])
        request.onerror = () => reject(new Error("Error fetching products"))

    })
}

async function updateProduct(product: Product): Promise<void> {}

async function deleteProduct(id: string): Promise<void> {}

// line-item operations

async function addLineItems(lineItems: LineItem[]): Promise<void> {
    const db = await dbReady
    return new Promise((resolve, reject) => {
        const transaction = db.transaction(["lineItems"], "readwrite")
        const objectStore = transaction.objectStore("lineItems")

        let completed = 0
        lineItems.forEach(lineItem => {
            const request = objectStore.add(lineItem)
            request.onsuccess = () => {
                completed++
                if (completed === lineItems.length) {
                    resolve()
                }
            }
            request.onerror = () => reject(new Error("Error adding line item"))
        })
    })

}

async function getLineItemsByTransactionId(transactionId: string): Promise<LineItem[]> {
    const db = await dbReady
    return new Promise((resolve, reject) => {
        const transaction = db.transaction(["lineItems"], "readonly")
        const objectStore = transaction.objectStore("lineItems")
        const index = objectStore.index("transactionId")
        const request = index.getAll(transactionId)
        request.onsuccess = () => resolve(request.result as LineItem[])
        request.onerror = () => reject(new Error("Error fetching line items by transaction ID"))
    })
}

async function updateLineItem(lineItem: LineItem): Promise<void> {}

async function deleteLineItem(id: string): Promise<void> {}

// transaction operations

async function addTransaction(transaction: Transaction): Promise<void> {
    const db = await dbReady
    return new Promise((resolve, reject) => {
        const transactionWithDB = db.transaction(["transactions"], "readwrite") // i went crazy for a straight 40 minutes over this!!
        const objectStore = transactionWithDB.objectStore("transactions")
        const request = objectStore.add(transaction)
        request.onsuccess = () => resolve()
        request.onerror = () => reject(new Error("Error adding transaction"))
    })
}

async function getTransactionById(id: string): Promise<Transaction | undefined> {
    const db = await dbReady
    
    return new Promise((resolve, reject) => {
        const transaction = db.transaction(["transactions"], "readonly")
        const objectStore = transaction.objectStore("transactions")
        const request = objectStore.get(id)
        request.onsuccess = () => resolve(request.result as Transaction | undefined)
        request.onerror = () => reject(new Error("Error fetching transaction by ID"))
    })
}

async function getAllTransactions(): Promise<Transaction[]> {
    const db = await dbReady

    return new Promise((resolve, reject) => {
        const transaction = db.transaction(["transactions"], "readonly")
        const objectStore = transaction.objectStore("transactions")
        const request = objectStore.getAll()
        request.onsuccess = () => resolve(request.result as Transaction[])
        request.onerror = () => reject(new Error("Error fetching transactions"))
    })
}

async function updateTransaction(transaction: Transaction): Promise<void> {}

async function deleteTransaction(id: string): Promise<void> {}

// discount operations

async function addDiscount(discount: Discount): Promise<void> {}

async function getDiscountById(id: string): Promise<Discount | undefined> {}

async function getAllDiscounts(): Promise<Discount[]> {}

async function updateDiscount(discount: Discount): Promise<void> {}

async function deleteDiscount(id: string): Promise<void> {}

// settings operations

async function getSettings(): Promise<Settings | undefined> {}

async function updateSettings(settings: Settings): Promise<void> {}

async function initializeSettings(defaultSettings: Settings): Promise<void> {}

async function deleteSettings(): Promise<void> {}

export {
  addProduct,
  getProductById,
  getAllProducts,
  updateProduct,
  deleteProduct,
  addLineItems,
  getLineItemsByTransactionId,
  updateLineItem,
  deleteLineItem,
  addTransaction,
  getTransactionById,
  getAllTransactions,
  updateTransaction,
  deleteTransaction,
  addDiscount,
  getDiscountById,
  getAllDiscounts,
  updateDiscount,
  deleteDiscount,
  getSettings,
  updateSettings,
  initializeSettings,
  deleteSettings,
}

export type { Product, LineItem, Transaction, Discount, Settings }