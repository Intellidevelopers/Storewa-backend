import argon2 from "argon2";
import { connectDatabase, disconnectDatabase } from "./config/database.js";
import { Business } from "./modules/businesses/business.model.js";
import { ProductCategory } from "./modules/categories/category.model.js";
import { Customer } from "./modules/customers/customer.model.js";
import { Discount } from "./modules/discounts/discount.model.js";
import { Order } from "./modules/orders/order.model.js";
import { Product } from "./modules/products/product.model.js";
import { Storefront } from "./modules/storefront/storefront.model.js";
import { Membership } from "./modules/team/membership.model.js";
import { User } from "./modules/users/user.model.js";
import { seedDefaultBusinessCategories, seedDefaultCategories } from "./modules/categories/category.defaults.js";

await connectDatabase();
await Promise.all([User.deleteMany({ email: /storewa\.dev$/ }), Business.deleteMany({ slug: "fashionhub-lagos" })]);
const owner = await User.create({ firstName: "Amina", lastName: "Okafor", email: "owner@storewa.dev", phone: "+2348012345678", passwordHash: await argon2.hash("Password123!") });
const business = await Business.create({ ownerId: owner._id, name: "FashionHub Lagos", slug: "fashionhub-lagos", category: "Fashion", whatsappNumber: "+2348012345678", city: "Lagos", state: "Lagos", onboardingCompleted: true, onboardingStep: 8 });
await Membership.create({ userId: owner._id, businessId: business._id, role: "OWNER", permissions: ["*"] });
await seedDefaultCategories(business._id);
await seedDefaultBusinessCategories(business._id);
const category = await ProductCategory.create({ businessId: business._id, name: "Sneakers", slug: "sneakers", sortOrder: 100 });
await Product.create([
  { businessId: business._id, categoryId: category._id, name: "Nike Air Max", slug: "nike-air-max", description: "Authentic Nike Air Max sneakers.", price: 85000, stockQuantity: 20, images: ["https://example.com/nike.jpg"] },
  { businessId: business._id, categoryId: category._id, name: "Classic Sneakers", slug: "classic-sneakers", description: "Everyday classic sneakers for Lagos style.", price: 45000, stockQuantity: 35, images: ["https://example.com/sneakers.jpg"] }
]);
await Customer.create({ businessId: business._id, name: "Chinedu Eze", phone: "+2348098765432", totalOrders: 1, totalSpent: 85000, averageOrderValue: 85000 });
await Discount.create({ businessId: business._id, code: "LAGOS10", type: "PERCENTAGE", value: 10, usageLimit: 100 });
await Storefront.create({ businessId: business._id, status: "PUBLISHED", draft: { name: business.name }, published: { name: business.name, description: "WhatsApp-first fashion store", whatsappCTA: business.whatsappNumber }, publishedAt: new Date() });
await Order.create({ businessId: business._id, orderNumber: "STW-DEMO-1", customerId: (await Customer.findOne({ businessId: business._id }))!._id, items: [], subtotal: 85000, total: 85000, customerSnapshot: { name: "Chinedu Eze" }, shippingAddress: { city: "Ikeja" } });
console.log("Seeded Storewa demo data: owner@storewa.dev / Password123!");
await disconnectDatabase();
