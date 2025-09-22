

// Iterative, safe tree builder to avoid stack overflows and handle mixed id types
module.exports = function buildTree(rawArr = [], parentId = "") {
    if (!Array.isArray(rawArr)) return [];

    // Normalize records to plain objects and string ids
    const records = rawArr.map(item => {
        if (!item) return null;
        // If it's a Mongoose document, toObject/lean is preferred upstream; but support both
        const obj = (typeof item.toObject === 'function') ? item.toObject() : Object.assign({}, item);
        obj.id = obj.id || (obj._id ? String(obj._id) : undefined);
        // Normalize parent_id to string ('' when missing)
        obj.parent_id = (obj.parent_id === null || typeof obj.parent_id === 'undefined') ? '' : String(obj.parent_id);
        // Default missing status to 'active' for display
        if (typeof obj.status === 'undefined' || obj.status === null || obj.status === '') obj.status = 'active';
        return obj;
    }).filter(Boolean);

    // Build lookup map: parentId -> [children]
    const childrenMap = new Map();
    records.forEach(r => {
        const p = r.parent_id || '';
        if (!childrenMap.has(p)) childrenMap.set(p, []);
        childrenMap.get(p).push(r);
    });

    // Iteratively build tree starting from provided parentId (normalize)
    const rootKey = (parentId === null || typeof parentId === 'undefined') ? '' : String(parentId);
    const result = [];
    let counter = 0;

    const stack = (childrenMap.get(rootKey) || []).map(node => ({ node, depth: 0 }));
    const parentSet = new Set(); // for cycle detection: track ancestor ids as we go per branch

    while (stack.length) {
        const { node, depth } = stack.shift();
        // Avoid self-parenting cycles
        if (node.id && node.parent_id && node.id === node.parent_id) continue;

        counter++;
        node.index = counter;

        // Attach children if any (we'll push them to stack)
        const kids = childrenMap.get(node.id || '') || [];
        if (kids.length) {
            // push children to the front so they appear after parent in iteration
            for (let i = kids.length - 1; i >= 0; i--) {
                stack.unshift({ node: kids[i], depth: depth + 1 });
            }
            node.children = kids;
        }

        result.push(node);
    }

    return result;
};