(async ()=>{
  try {
    require('dotenv').config({ path: __dirname + '/../.env' });
    const mongoose = require('mongoose');
    const Product = require('../models/product.model');
  const helper = require('../helper/aiChatbot');

  await mongoose.connect(process.env.MONGO_URL || 'mongodb://localhost:27017/test', { useNewUrlParser: true, useUnifiedTopology: true });
  const sample = await Product.findOne({ embedding: { $exists: true, $ne: [] } }).lean();
  if (!sample) { console.log('no sample embedding'); process.exit(0); }
    const results = await helper.findNearestByEmbedding(sample.embedding, 10);
    console.log('results count', results.length);
    console.log(results.map(r=>({id: r._id, title: r.title, stock: r.stock, status: r.status}))); 
    await mongoose.disconnect();
    process.exit(0);
  } catch (e){ console.error(e); process.exit(1);} 
})();
