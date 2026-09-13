// generate IDs based on time
function generateId(): string {
    return Date.now().toString(36) + Math.random().toString(36).substr(2, 5)
}

export { generateId }