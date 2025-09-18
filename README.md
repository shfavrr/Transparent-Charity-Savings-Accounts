# 🌍 Transparent Charity Savings Accounts

Welcome to a revolutionary platform for transparent charity savings on the Stacks blockchain! This project ensures that every donation is tracked, allocated, and disbursed transparently, fostering trust and accountability in charitable giving.

## ✨ Features

🔄 **Donor Contributions**: Donate STX (Stacks' native token) to specific charity campaigns.  
📊 **Transparent Allocation**: View how funds are allocated to predefined categories (e.g., education, healthcare, disaster relief).  
🔍 **Immutable Tracking**: Every transaction and allocation is recorded immutably on the blockchain.  
✅ **Donor Verification**: Donors can verify their contributions and track fund usage.  
🛑 **Fraud Prevention**: Restrict unauthorized withdrawals and ensure funds are used as intended.  
📈 **Public Reporting**: Generate public reports of fund usage for transparency.  
🔔 **Donor Notifications**: Notify donors when funds are allocated or disbursed.  
🔐 **Admin Controls**: Charity admins manage campaigns and allocations with secure permissions.

## 🛠 How It Works

### For Donors
1. Browse active charity campaigns via the `campaign-registry` contract.
2. Donate STX to a campaign using the `donation-manager` contract.
3. Receive a unique donation ID to track your contribution.
4. Use `donation-tracker` to verify your donation and see how funds are allocated.
5. Get notified via `notification-system` when funds are disbursed.

### For Charities
1. Register a campaign with predefined allocation categories using `campaign-registry`.
2. Allocate funds to categories (e.g., 50% to education, 30% to healthcare) via `fund-allocator`.
3. Disburse funds to verified recipients using `disbursement-manager`.
4. Generate transparent reports with `reporting-system`.

### For Verifiers
1. Query campaign details and fund allocations using `campaign-registry` and `reporting-system`.
2. Verify donation authenticity via `donation-tracker`.
3. Audit disbursements to ensure compliance with allocation rules using `disbursement-manager`.

