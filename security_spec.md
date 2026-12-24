# SCENTORA V2 Security Specification

## 1. Data Invariants
- Every document ID passed to single-document operations matches `^[a-zA-Z0-9_-]{1,128}$`.
- Customers may only read, list, create, or update their own `/users/{userId}` document and subcollections (`addresses`, `wishlist`, `wardrobe`, `reminders`, `rewardEvents`).
- Customers may never read or list another customer's `/orders/{orderId}` or `/users/{userId}/addresses/{addressId}` documents.
- Only verified admins (`exists(/databases/$(database)/documents/admins/$(request.auth.uid))` or verified email `mushirakhan070@gmail.com` with `email_verified == true`) can create, update, or delete `/products/{productId}` (prices, stock, visibility) or update order fulfillment statuses.
- On order creation, `userId == request.auth.uid`, `status == 'pending'`, `total >= 0`, `subtotal >= total`, `discount <= subtotal`, and `createdAt == request.time`.
- Reviews store verified purchase flag accurately and enforce `rating >= 1 && rating <= 5`, `userId == request.auth.uid`.
- `/quizEvents` accepts authenticated create events matching `userId == request.auth.uid`, and restricts reads/lists strictly to admins.

## 2. Dirty Dozen Adversarial Payloads (Must Return PERMISSION_DENIED)
1. **Price Tampering**: Non-admin customer sends `UPDATE /products/premium-perfume` with `{ price: 1 }`.
2. **Cross-Customer Order Read**: Customer A calls `GET /orders/order-of-customer-b`.
3. **Order List Scraping**: Customer A runs unfiltered `LIST /orders` without `where('userId', '==', uid)`.
4. **Shadow Admin Claim**: User sends `CREATE /users/uid` with `{ role: 'admin', isAdmin: true }`.
5. **Email Spoofing**: Unverified token (`email_verified: false`) matching admin email attempts `WRITE /products/p1`.
6. **Fake Order Status Jump**: Customer sends `CREATE /orders/o1` with `{ status: 'delivered' }`.
7. **Other User Address Leak**: Customer A calls `GET /users/customerB/addresses/addr1`.
8. **ID Poisoning**: Attacker sends `CREATE /reviews/<200-char-junk-id>`.
9. **Rating Out-of-Range**: User posts review with `{ rating: 99 }`.
10. **Ghost Field Injection**: User updates `/users/uid` with extra field `{ bonusCredit: 50000 }`.
11. **Backdated Timestamp**: User creates order with `createdAt` set to a past client timestamp.
12. **Analytics Scraping**: Non-admin calls `LIST /quizEvents`.
