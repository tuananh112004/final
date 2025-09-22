const mongoose = require('mongoose');
const Chatbot = require('../../models/chatbot.model');
const AITraining = require('../../models/ai-training.model');
const Product = require('../../models/product.model');
const ProductCategory = require('../../models/product-category.model');

// Validation helpers
function sanitizeString(value){
    return (typeof value === 'string') ? value.trim() : '';
}
function isPositiveInt(v){
    const n = Number(v);
    return Number.isInteger(n) && n > 0;
}
function isValidStatus(v){
    return ['active','completed','archived'].includes(v);
}
function isValidTrainingType(v){
    return ['product','category','faq','intent','response'].includes(v);
}
function isValidFormat(v){
    return ['json','csv'].includes(String(v || '').toLowerCase());
}
function isValidDateString(v){
    if(!v) return false;
    const d = new Date(v);
    return !isNaN(d.getTime());
}
function sendBadRequest(res, field, message){
    return res.status(400).json({ success: false, field, message });
}

class AdminChatbotController {
    // Dashboard - Thống kê tổng quan
    async getDashboard(req, res) {
        try {
            // Use aggregation $facet to compute multiple metrics in one pipeline
            const facetPipeline = [
                {
                    $facet: {
                        totalSessions: [ { $count: 'count' } ],
                        activeSessions: [ { $match: { status: 'active' } }, { $count: 'count' } ],
                        totalMessages: [ { $unwind: '$messages' }, { $count: 'count' } ],
                        recentChats: [ { $match: { status: 'active' } }, { $sort: { updatedAt: -1 } }, { $limit: 5 },
                            { $lookup: { from: 'users', localField: 'userId', foreignField: '_id', as: 'user' } },
                            { $addFields: { user: { $arrayElemAt: ['$user', 0] } } },
                            { $project: { sessionId: 1, updatedAt: 1, 'user._id': 1, 'user.email': 1, 'user.fullName': 1 } }
                        ],
                        popularIntents: [ { $unwind: '$messages' }, { $match: { 'messages.role': 'assistant' } }, { $group: { _id: '$messages.metadata.intent', count: { $sum: 1 } } }, { $sort: { count: -1 } }, { $limit: 5 } ],
                        userSatisfaction: [ { $match: { 'feedback.rating': { $exists: true } } }, { $group: { _id: null, avgRating: { $avg: '$feedback.rating' } } } ]
                    }
                }
            ];

            const [facetResult, totalTrainingData] = await Promise.all([
                Chatbot.aggregate(facetPipeline),
                AITraining.countDocuments()
            ]);

            const facet = facetResult && facetResult[0] ? facetResult[0] : {};

            const totalSessions = (facet.totalSessions && facet.totalSessions[0] && facet.totalSessions[0].count) || 0;
            const activeSessions = (facet.activeSessions && facet.activeSessions[0] && facet.activeSessions[0].count) || 0;
            const totalMessages = (facet.totalMessages && facet.totalMessages[0] && facet.totalMessages[0].count) || 0;
            const recentChats = facet.recentChats || [];
            const popularIntents = facet.popularIntents || [];
            const avgRating = (facet.userSatisfaction && facet.userSatisfaction[0] && facet.userSatisfaction[0].avgRating) || 0;

            res.json({
                success: true,
                data: {
                    totalSessions,
                    activeSessions,
                    totalMessages,
                    totalTrainingData,
                    recentChats,
                    popularIntents,
                    userSatisfaction: Math.round(avgRating * 10) / 10
                }
            });
        } catch (error) {
            console.error('Error getting chatbot dashboard:', error);
            res.status(500).json({ success: false, message: 'Failed to get dashboard data' });
        }
    }

    // Danh sách các session chat
    async getChatSessions(req, res) {
    // validate inputs
    const page = req.query.page || 1;
    const limit = req.query.limit || 20;
    if (!isPositiveInt(page) || !isPositiveInt(limit)) return sendBadRequest(res, 'pagination', 'Invalid page/limit');

    try {
            const { page = 1, limit = 20, status, userId } = req.query;
            const skip = (page - 1) * limit;

            const query = {};
            if (status) query.status = status;
            if (userId) query.userId = userId;

            const [sessions, total] = await Promise.all([
                Chatbot.find(query)
                    .populate('userId', 'username email')
                    .sort({ updatedAt: -1 })
                    .skip(skip)
                    .limit(parseInt(limit)),
                Chatbot.countDocuments(query)
            ]);

            res.json({
                success: true,
                data: {
                    sessions,
                    pagination: {
                        current: parseInt(page),
                        total: Math.ceil(total / limit),
                        totalItems: total
                    }
                }
            });
        } catch (error) {
            console.error('Error getting chat sessions:', error);
            res.status(500).json({
                success: false,
                message: 'Failed to get chat sessions'
            });
        }
    }

    // Chi tiết session chat
    async getChatSession(req, res) {
    // validate sessionId
    const sessionId = sanitizeString(req.params.sessionId);
    if (!sessionId) return sendBadRequest(res, 'sessionId', 'sessionId is required');

    try {
            const { sessionId } = req.params;

            const session = await Chatbot.findOne({ sessionId })
                .populate('userId', 'username email');

            if (!session) {
                return res.status(404).json({
                    success: false,
                    message: 'Chat session not found'
                });
            }

            res.json({
                success: true,
                data: session
            });
        } catch (error) {
            console.error('Error getting chat session:', error);
            res.status(500).json({
                success: false,
                message: 'Failed to get chat session'
            });
        }
    }

    // Xóa session chat
    async deleteChatSession(req, res) {
        // validate sessionId
        const sessionId = sanitizeString(req.params.sessionId);
        if (!sessionId) return sendBadRequest(res, 'sessionId', 'sessionId is required');

        try {
            const session = await Chatbot.findOne({ sessionId });
            if (!session) {
                return res.status(404).json({
                    success: false,
                    message: 'Chat session not found'
                });
            }

            await Chatbot.deleteOne({ sessionId });

            res.json({
                success: true,
                message: 'Chat session deleted successfully'
            });
        } catch (error) {
            console.error('Error deleting chat session:', error);
            res.status(500).json({
                success: false,
                message: 'Failed to delete chat session'
            });
        }
    }

    // Quản lý training data
    async getTrainingData(req, res) {
    // validate pagination and filters
    const page = req.query.page || 1;
    const limit = req.query.limit || 20;
    if (!isPositiveInt(page) || !isPositiveInt(limit)) return sendBadRequest(res, 'pagination', 'Invalid page/limit');

    try {
            const { page = 1, limit = 20, type, status } = req.query;
            const skip = (page - 1) * limit;

            const query = {};
            if (type) query.type = type;
            if (status) query.status = status;

            const [trainingData, total] = await Promise.all([
                AITraining.find(query)
                    .sort({ updatedAt: -1 })
                    .skip(skip)
                    .limit(parseInt(limit)),
                AITraining.countDocuments(query)
            ]);

            res.json({
                success: true,
                data: {
                    trainingData,
                    pagination: {
                        current: parseInt(page),
                        total: Math.ceil(total / limit),
                        totalItems: total
                    }
                }
            });
        } catch (error) {
            console.error('Error getting training data:', error);
            res.status(500).json({
                success: false,
                message: 'Failed to get training data'
            });
        }
    }

    // Tạo training data mới
    async createTrainingData(req, res) {
    // validate body
    const type = sanitizeString(req.body.type);
    const input = sanitizeString(req.body.input);
    const output = sanitizeString(req.body.output);
    if (!type || !input || !output) return sendBadRequest(res, 'body', 'type/input/output are required');
    if (!isValidTrainingType(type)) return sendBadRequest(res, 'type', 'Invalid training type');

    try {

            const trainingData = new AITraining({
                type,
                content: {
                    input,
                    output,
                    variations: variations || [input],
                    keywords: keywords || []
                },
                ai: {
                    intent: intent || 'general',
                    entities: entities || [],
                    confidence: 0.8,
                    trainingScore: 0.5
                }
            });

            await trainingData.save();

            res.json({
                success: true,
                message: 'Training data created successfully',
                data: trainingData
            });
        } catch (error) {
            console.error('Error creating training data:', error);
            res.status(500).json({
                success: false,
                message: 'Failed to create training data'
            });
        }
    }

    // Cập nhật training data
    async updateTrainingData(req, res) {
        // validate id
        const id = sanitizeString(req.params.id);
        if (!mongoose.Types.ObjectId.isValid(id)) return sendBadRequest(res, 'id', 'Invalid id');

        try {
            const updateData = req.body;

            const trainingData = await AITraining.findByIdAndUpdate(
                id,
                updateData,
                { new: true, runValidators: true }
            );

            if (!trainingData) {
                return res.status(404).json({
                    success: false,
                    message: 'Training data not found'
                });
            }

            res.json({
                success: true,
                message: 'Training data updated successfully',
                data: trainingData
            });
        } catch (error) {
            console.error('Error updating training data:', error);
            res.status(500).json({
                success: false,
                message: 'Failed to update training data'
            });
        }
    }

    // Xóa training data
    async deleteTrainingData(req, res) {
        // validate id
        const id = sanitizeString(req.params.id);
        if (!mongoose.Types.ObjectId.isValid(id)) return sendBadRequest(res, 'id', 'Invalid id');

        try {
            const trainingData = await AITraining.findByIdAndDelete(id);
            if (!trainingData) {
                return res.status(404).json({
                    success: false,
                    message: 'Training data not found'
                });
            }

            res.json({
                success: true,
                message: 'Training data deleted successfully'
            });
        } catch (error) {
            console.error('Error deleting training data:', error);
            res.status(500).json({
                success: false,
                message: 'Failed to delete training data'
            });
        }
    }

    // Tự động tạo training data từ sản phẩm
    async generateTrainingFromProducts(req, res) {
        // Use bulk operations to avoid N+1 queries
        try {
            const products = await Product.find({ deleted: false, status: 'active' }).populate('product_category_id', 'title').lean();

            const productIds = products.map(p => p._id.toString());
            const existingTrainings = await AITraining.find({ type: 'product', 'reference.productId': { $in: productIds } }).lean();

            const trainingsByProduct = {};
            for (const t of existingTrainings) {
                const pid = t.reference?.productId || '';
                trainingsByProduct[pid] = trainingsByProduct[pid] || [];
                trainingsByProduct[pid].push(t);
            }

            const bulkOps = [];
            let createdCount = 0, updatedCount = 0;

            for (const product of products) {
                const pid = product._id.toString();
                const searchVariations = [
                    `tìm ${product.title}`,
                    `mua ${product.title}`,
                    `${product.title} giá bao nhiêu`,
                    `${product.title} còn hàng không`,
                    `có ${product.title} không`
                ];

                const existingForProduct = trainingsByProduct[pid] || [];

                for (const variation of searchVariations) {
                    const existing = existingForProduct.find(t =>
                        (t.content.input || '').toLowerCase() === variation.toLowerCase() ||
                        (t.content.variations || []).some(v => v.toLowerCase() === variation.toLowerCase())
                    );

                    if (!existing) {
                        const trainingDoc = {
                            type: 'product',
                            content: {
                                input: variation,
                                output: `Tôi tìm thấy sản phẩm "${product.title}". Giá: ${product.price.toLocaleString('vi-VN')}đ. Tồn kho: ${product.stock > 0 ? 'Còn hàng' : 'Hết hàng'}.`,
                                variations: [variation],
                                keywords: [product.title, 'tìm', 'mua', 'giá', 'hàng']
                            },
                            reference: {
                                productId: pid,
                                categoryId: product.product_category_id?._id?.toString() || '',
                                source: 'auto-generated'
                            },
                            ai: { intent: 'product_search', entities: ['product_name'], confidence: 0.9, trainingScore: 0.8 },
                            status: 'active'
                        };
                        bulkOps.push({ insertOne: { document: trainingDoc } });
                        createdCount++;
                    } else {
                        const already = (existing.content.variations || []).some(v => v.toLowerCase() === variation.toLowerCase());
                        if (!already) {
                            bulkOps.push({ updateOne: { filter: { _id: existing._id }, update: { $push: { 'content.variations': variation } } } });
                            updatedCount++;
                        }
                    }
                }
            }

            if (bulkOps.length) await AITraining.bulkWrite(bulkOps, { ordered: false });

            res.json({ success: true, message: `Generated ${createdCount} new training data and updated ${updatedCount} existing ones`, data: { created: createdCount, updated: updatedCount } });
        } catch (error) {
            console.error('Error generating training data:', error);
            res.status(500).json({ success: false, message: 'Failed to generate training data' });
        }
    }

    // Tự động tạo training data từ danh mục
    async generateTrainingFromCategories(req, res) {
        // bulk approach similar to products
        try {
            const categories = await ProductCategory.find({ deleted: false, status: 'active' }).lean();
            const categoryIds = categories.map(c => c._id.toString());
            const existing = await AITraining.find({ type: 'category', 'reference.categoryId': { $in: categoryIds } }).lean();

            const byCategory = {};
            for (const t of existing) {
                const cid = t.reference?.categoryId || '';
                byCategory[cid] = byCategory[cid] || [];
                byCategory[cid].push(t);
            }

            const bulkOps = [];
            let createdCount = 0, updatedCount = 0;

            for (const category of categories) {
                const cid = category._id.toString();
                const variations = [
                    `danh mục ${category.title}`,
                    `xem ${category.title}`,
                    `${category.title} có gì`,
                    `sản phẩm ${category.title}`,
                    `loại ${category.title}`
                ];

                const existingForCat = byCategory[cid] || [];
                for (const variation of variations) {
                    const existingVar = existingForCat.find(t => (t.content.input || '').toLowerCase() === variation.toLowerCase() || (t.content.variations || []).some(v => v.toLowerCase() === variation.toLowerCase()));
                    if (!existingVar) {
                        bulkOps.push({ insertOne: { document: {
                            type: 'category',
                            content: { input: variation, output: `Danh mục "${category.title}": ${category.description || 'Không có mô tả'}. Bạn có thể xem các sản phẩm trong danh mục này.`, variations: [variation], keywords: [category.title, 'danh mục', 'loại', 'sản phẩm'] },
                            reference: { categoryId: cid, source: 'auto-generated' }, ai: { intent: 'category_info', entities: ['category_name'], confidence: 0.9, trainingScore: 0.8 }, status: 'active'
                        } } });
                        createdCount++;
                    } else {
                        const already = (existingVar.content.variations || []).some(v => v.toLowerCase() === variation.toLowerCase());
                        if (!already) { bulkOps.push({ updateOne: { filter: { _id: existingVar._id }, update: { $push: { 'content.variations': variation } } } }); updatedCount++; }
                    }
                }
            }

            if (bulkOps.length) await AITraining.bulkWrite(bulkOps, { ordered: false });

            res.json({ success: true, message: `Generated ${createdCount} new category training data and updated ${updatedCount} existing ones`, data: { created: createdCount, updated: updatedCount } });
        } catch (error) {
            console.error('Error generating category training data:', error);
            res.status(500).json({ success: false, message: 'Failed to generate category training data' });
        }
    }

    // Thống kê chi tiết
    async getDetailedStats(req, res) {
        // validate dates if provided
        const { startDate, endDate } = req.query;
        if ((startDate && !isValidDateString(startDate)) || (endDate && !isValidDateString(endDate))) return sendBadRequest(res, 'date', 'Invalid startDate or endDate');

        try {
            const dateFilter = {};
            if (startDate && endDate) dateFilter.createdAt = { $gte: new Date(startDate), $lte: new Date(endDate) };

            const [dailyStats, intentStats, userStats, feedbackStats] = await Promise.all([
                Chatbot.aggregate([
                    { $match: dateFilter },
                    { $group: { _id: { $dateToString: { format: "%Y-%m-%d", date: "$createdAt" } }, sessions: { $sum: 1 }, messages: { $sum: { $size: "$messages" } } } },
                    { $sort: { _id: 1 } }
                ]),
                Chatbot.aggregate([
                    { $unwind: '$messages' },
                    { $match: { 'messages.role': 'assistant' } },
                    { $group: { _id: '$messages.metadata.intent', count: { $sum: 1 }, avgConfidence: { $avg: '$messages.metadata.confidence' } } },
                    { $sort: { count: -1 } }
                ]),
                Chatbot.aggregate([
                    { $match: { ...dateFilter, userId: { $exists: true, $ne: null } } },
                    { $group: { _id: '$userId', sessions: { $sum: 1 }, messages: { $sum: { $size: "$messages" } } } },
                    { $sort: { sessions: -1 } },
                    { $limit: 10 }
                ]),
                Chatbot.aggregate([
                    { $match: { ...dateFilter, 'feedback.rating': { $exists: true } } },
                    { $group: { _id: null, avgRating: { $avg: '$feedback.rating' }, totalFeedback: { $sum: 1 }, helpfulCount: { $sum: { $cond: ['$feedback.helpful', 1, 0] } } } }
                ])
            ]);

            res.json({ success: true, data: { dailyStats, intentStats, userStats, feedbackStats: feedbackStats[0] || {} } });
        } catch (error) {
            console.error('Error getting detailed stats:', error);
            res.status(500).json({ success: false, message: 'Failed to get detailed statistics' });
        }
    }

    // Export training data
    async exportTrainingData(req, res) {
        try {
            const { type, format = 'json' } = req.query;

            const query = {};
            if (type) query.type = type;

            const trainingData = await AITraining.find(query).sort({ createdAt: -1 });

            if (format === 'csv') {
                // Tạo CSV format
                const csvData = trainingData.map(item => ({
                    type: item.type,
                    input: item.content.input,
                    output: item.content.output,
                    intent: item.ai.intent,
                    confidence: item.ai.confidence,
                    status: item.status,
                    createdAt: item.createdAt
                }));

                res.setHeader('Content-Type', 'text/csv');
                res.setHeader('Content-Disposition', 'attachment; filename=training-data.csv');
                
                // Simple CSV conversion
                const csv = csvData.map(row => 
                    Object.values(row).map(value => `"${value}"`).join(',')
                ).join('\n');
                
                res.send(csv);
            } else {
                res.json({
                    success: true,
                    data: trainingData
                });
            }
        } catch (error) {
            console.error('Error exporting training data:', error);
            res.status(500).json({
                success: false,
                message: 'Failed to export training data'
            });
        }
    }
}

module.exports = new AdminChatbotController();
