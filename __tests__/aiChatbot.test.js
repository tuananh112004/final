/*
  Tests: helper/aiChatbot (đơn vị)
  - generateProductSearchResponse for __ALL_PRODUCTS__: trả về danh sách đầy đủ sản phẩm
  - generateRAGProductAnswer for 'có sữa không': quick-response trả về sản phẩm sữa (Milo, Ovaltine)
*/
const ai = require('../helper/aiChatbot');

// Mock the Product model used by the helper so tests don't need a real DB
jest.mock('../models/product.model', () => ({
  find: jest.fn(),
  updateOne: jest.fn()
}));

const Product = require('../models/product.model');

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
  // Ensure Gemini key is absent so helper uses local summaries in tests
  delete process.env.GOOGLE_API_KEY;
});

// Test: generateProductSearchResponse trả về danh sách đầy đủ khi token '__ALL_PRODUCTS__' được tìm thấy
// - Mock Product.find để trả về một mảng sản phẩm
// - Kỳ vọng helper gọi Product.find với { deleted: false } và chuỗi kết quả chứa tên sản phẩm
test('generateProductSearchResponse returns full list for __ALL_PRODUCTS__', async () => {
  const docs = [
    { title: 'Coca-Cola 330ml', _id: '68b3fbf2bcf8dddfd779d9ea', price: 10000, stock: 1000 },
    { title: 'Pepsi lon 330ml', _id: '68b3fc2ebcf8dddfd779d9fb', price: 10000, stock: 1000 },
    { title: 'ewe', _id: '68b3da448f825498ce61c154', price: 0, stock: 0 }
  ];
  Product.find.mockImplementationOnce(() => makeQuery(docs));

  const res = await ai.generateProductSearchResponse([{ type: 'product_name', value: '__ALL_PRODUCTS__' }]);

  expect(Product.find).toHaveBeenCalledWith({ deleted: false });
  expect(res).toMatch(/Coca-Cola 330ml/);
  expect(res).toMatch(/Pepsi lon 330ml/);
  expect(res).toMatch(/ewe/);
});

// Test: generateRAGProductAnswer xử lý truy vấn 'có sữa không'
// - Mock Product.find để trả về các sản phẩm sữa (Milo/Ovaltine)
// - Kỳ vọng trả về chuỗi chứa tên sản phẩm và thông tin tình trạng kho
test('generateRAGProductAnswer returns milk products for "có sữa không"', async () => {
  const milkDocs = [
    { title: 'Ovaltine hộp 180ml', _id: '68b3fd7659e8ebc1120929c1', price: 8000, stock: 1 },
    { title: 'Milo hộp 180ml', _id: '68b3fd9259e8ebc1120929d4', price: 8000, stock: 0 }
  ];
  // The helper's milk quick-response calls Product.find with a regex; return milkDocs
  Product.find.mockImplementationOnce(() => makeQuery(milkDocs));

  const resp = await ai.generateRAGProductAnswer('có sữa không');
  expect(resp).toMatch(/Ovaltine/);
  expect(resp).toMatch(/Milo/);
  // Should mention stock status for Milo (hết hàng)
  expect(resp).toMatch(/hết hàng|không có|có sữa/gi);
});
