export const DEFAULT_SOUVENIRS = [
  {
    id: "suv-tote",
    name: "Albichide Canvas Tote",
    category: "Apparel & Bags",
    price: 450,
    stock: 25,
    images: ["assets/souvenir-tote.jpg"],
    description: "Heavyweight natural canvas tote with resort wave print.",
  },
  {
    id: "suv-hat",
    name: "Woven Sun Hat",
    category: "Resort Wear",
    price: 380,
    stock: 18,
    images: ["assets/souvenir-hat.jpg"],
    description: "Lightweight wide-brim hat for sunny days by the pool.",
  },
  {
    id: "suv-mug",
    name: "Ceramic Retreat Mug",
    category: "Keepsakes",
    price: 290,
    stock: 30,
    images: ["assets/souvenir-mug.jpg"],
    description: "Matte stoneware mug inspired by Albichide mornings.",
  },
  {
    id: "suv-magnet",
    name: "Handcrafted Wood Magnet",
    category: "Keepsakes",
    price: 120,
    stock: 160,
    images: ["assets/souvenir-magnet (1).jpg", "assets/souvenir-magnet (2).jpg", "assets/souvenir-magnet (3).jpg", "assets/souvenir-magnet (4).jpg", "assets/souvenir-magnet (5).jpg", "assets/souvenir-magnet (6).jpg", "assets/souvenir-magnet (7).jpg", "assets/souvenir-magnet (8).jpg"],
    description: "Miniature wood magnet with resort logo and wave motif.",
  },
];

export function souvenirPhotos(product) {
  if (Array.isArray(product?.images) && product.images.length) return product.images;
  return DEFAULT_SOUVENIRS.find(item => item.id === product.id)?.images || [];
}
