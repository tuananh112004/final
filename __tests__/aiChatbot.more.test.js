/*
  Tests: helper/aiChatbot (thêm)
  - generateNutritionInfo: trích xuất thông tin dinh dưỡng từ mô tả
  - generatePriceInquiryResponse: trả về giá và tình trạng kho
  - generateStockCheckResponse: báo hết hàng chính xác
  - generateCategoryInfoResponse: liệt kê sản phẩm theo danh mục
  - generateRecommendationResponse: sử dụng getRecommendations
  - ensureProductEmbedding: gọi API embedding và lưu embedding
  - generateResponse: tích hợp embedding + chat API
*/
const ai = require('../helper/aiChatbot');

jest.mock('../models/product.model', () => ({
  find: jest.fn(),
  updateOne: jest.fn()
}));

jest.mock('../models/product-category.model', () => ({
  find: jest.fn()
}));

const Product = require('../models/product.model');
const ProductCategory = require('../models/product-category.model');

function makeQuery(docs) {
  return {
    sort: () => ({
      limit: () => Promise.resolve(docs),
      lean: () => Promise.resolve(docs)
    }),
    limit: () => Promise.resolve(docs),
    lean: () => Promise.resolve(docs)
  };
}

beforeEach(() => {
  jest.resetAllMocks();
  delete process.env.GOOGLE_API_KEY;
});

// Test: generateNutritionInfo
// - Mock searchProducts để trả về sản phẩm có mô tả chứa thông tin dinh dưỡng
// - Kỳ vọng chuỗi trả về chứa 'Đường' và 'Calories'
test('generateNutritionInfo extracts sugar and calories', async () => {
  const p = { title: 'Test', description: 'Thành phần... Đường: 5g. Calories: 120kcal' };
  jest.spyOn(ai, 'searchProducts').mockResolvedValueOnce([p]);
  const res = await ai.generateNutritionInfo('Test');
  expect(res).toMatch(/Đường: 5g/);
  expect(res).toMatch(/Calories:/);
});

// Test: generatePriceInquiryResponse
// - Mock searchProducts trả về sản phẩm có price/stock
// - Kỳ vọng chuỗi trả về chứa giá (định dạng) và thông tin còn hàng
test('generatePriceInquiryResponse returns price and stock status', async () => {
  const prod = { title: 'Coke', price: 10000, stock: 2, description: '' };
  jest.spyOn(ai, 'searchProducts').mockResolvedValueOnce([prod]);
  const resp = await ai.generatePriceInquiryResponse([{ type: 'product_name', value: 'Coke' }]);
  expect(resp).toMatch(/Giá: 10.000đ/);
  expect(resp).toMatch(/Còn hàng/);
});

// Test: generateStockCheckResponse
// - Mock searchProducts trả về sản phẩm hết hàng và kiểm tra chuỗi trả về
test('generateStockCheckResponse reports out-of-stock correctly', async () => {
  const prod = { title: 'ewe', price: 0, stock: 0, description: '' };
  jest.spyOn(ai, 'searchProducts').mockResolvedValueOnce([prod]);
  const resp = await ai.generateStockCheckResponse([{ type: 'product_name', value: 'ewe' }]);
  expect(resp).toMatch(/Hết hàng/);
});

// Test: generateCategoryInfoResponse
// - Mock ProductCategory.find và searchProducts, kiểm tra chuỗi mô tả danh mục và số lượng sản phẩm
test('generateCategoryInfoResponse lists products in category', async () => {
  const cat = { _id: 'cat1', title: 'Drinks', description: 'Beverages' };
  const prods = [ { title: 'Coke', price: 10000 }, { title: 'Pepsi', price: 10000 } ];
  ProductCategory.find.mockImplementationOnce(() => makeQuery([cat]));
  jest.spyOn(ai, 'searchProducts').mockResolvedValueOnce(prods);
  const res = await ai.generateCategoryInfoResponse([{ type: 'category_name', value: 'Drinks' }]);
  expect(res).toMatch(/Danh mục "Drinks"/);
  expect(res).toMatch(/Có 2 sản phẩm/);
});

// Test: generateRecommendationResponse
// - Mock getRecommendations để trả về sản phẩm sample và kiểm tra tên xuất hiện trong kết quả
test('generateRecommendationResponse uses getRecommendations', async () => {
  // spy on getRecommendations and return sample products
  const recs = [ { title: 'A', price: 5000, stock: 10 } ];
  jest.spyOn(ai, 'getRecommendations').mockResolvedValueOnce(recs);
  const res = await ai.generateRecommendationResponse([], {});
  expect(res).toMatch(/A/);
});

// Test: ensureProductEmbedding
// - Mock _callEmbeddingAPI để trả về vector embedding
// - Kỳ vọng Product.updateOne được gọi để lưu embedding
test('ensureProductEmbedding calls embedding API and updates product', async () => {
  const prod = { _id: 'p1', title: 'P', description: 'desc' };
  const emb = [0.1,0.2,0.3];
  jest.spyOn(ai, '_callEmbeddingAPI').mockResolvedValueOnce(emb);
  Product.updateOne.mockResolvedValueOnce({});
  const res = await ai.ensureProductEmbedding(prod);
  expect(res).toEqual(emb);
  expect(Product.updateOne).toHaveBeenCalledWith({ _id: 'p1' }, { $set: { embedding: emb } });
});

// Test: generateResponse (integration nhỏ)
// - Mock embedding + nearest retrieval + callChatAPI để kiểm tra luồng trả về reply
test('generateResponse uses embedding path and calls chat API', async () => {
  // simulate embedding returned
  const queryEmb = [0.1,0.2,0.3];
  jest.spyOn(ai, '_callEmbeddingAPI').mockResolvedValueOnce(queryEmb);
  // mock findNearestByEmbedding to return results
  jest.spyOn(ai, 'findNearestByEmbedding').mockResolvedValueOnce([
    { title: 'Coke', _id: '1', price: 10000, stock: 5 }
  ]);
  // mock _callChatAPI to return a generated reply
  jest.spyOn(ai, '_callChatAPI').mockResolvedValueOnce('Generated reply from Gemini');

  const reply = await ai.generateResponse({ intent: 'general_question' }, { originalMessage: 'something' });
  expect(reply).toBe('Generated reply from Gemini');
});
