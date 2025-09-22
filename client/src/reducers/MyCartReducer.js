const MyCartReducer = (current, action) => {
    if (action.type === 'update') {
        let total = 0;
        try {
            const cart = JSON.parse(localStorage.getItem('cart') || '{}');
            for (const x of Object.values(cart || {})) {
                total += Number(x.quantity) || 0;
            }
        } catch (e) {
            // fallback to zero on parse error
            total = 0;
        }
        return total;
    }

    return current;
}

export default MyCartReducer;