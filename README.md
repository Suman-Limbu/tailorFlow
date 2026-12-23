# TailorFlow – Digital Tailoring Management System

**TailorFlow** is a web-based Digital Tailoring Management System designed to modernize traditional tailoring shop operations. It replaces manual notebooks and paper-based record keeping with a centralized digital platform for managing customers, garment measurements, orders, tailor assignments, and production progress.

The system provides separate dashboards for administrators, tailors, and customers, making it easier to manage daily tailoring operations, monitor order progress, and improve communication between customers and tailoring staff.

## ✨ Features

### 🔐 Authentication & Authorization
- Secure user registration and login.
- JWT-based authentication.
- Password hashing using bcrypt.
- Role-based access control.
- Protected routes based on user roles.
- Separate dashboards for Admin, Tailor, and Customer.

### 👨‍💼 Admin Dashboard
- Overview of tailoring shop activities.
- Manage customer records.
- Manage tailor and staff accounts.
- View and manage tailoring orders.
- Monitor order progress and production status.
- Assign tailors to orders.
- View dashboard statistics.
- Manage notifications.

### 👥 Customer Management
- Maintain customer profiles and information.
- Store customer contact details.
- Access customer records.
- View customer-related order information.

### 📏 Measurement Management
- Store customer garment measurements.
- Maintain measurement records for different garments.
- Access previously saved measurements.
- Reduce repeated manual measurement recording.

### 📦 Order Management
- Create and manage tailoring orders.
- Associate orders with customer records.
- Track order details and status.
- Manage order production stages.
- Assign tailors to orders.
- Support order status updates:
  - Pending
  - Working
  - Completed
  - Cancelled

### 🧵 Tailor Dashboard
- View assigned tailoring orders.
- Access relevant customer and measurement information.
- Monitor assigned work.
- Update order progress.

### 🛍️ Customer Dashboard
- Access customer account information.
- View personal order history.
- Track order progress.
- Check the current status of tailoring orders.

### 🔔 Notifications
- Notification management.
- Keep users informed about relevant order updates and activities.

## 🛠️ Tech Stack

### Frontend
- **React.js** – Component-based user interface.
- **TypeScript** – Static type checking.
- **Vite** – Frontend development and build tooling.
- **Tailwind CSS v4** – Styling and responsive UI.
- **React Router DOM** – Client-side routing.
- **TanStack Query** – Server-state management and data fetching.
- **Axios** – HTTP requests.
- **Lucide React** – Icons.

### Backend
- **Node.js** – JavaScript runtime.
- **Express.js** – REST API development.
- **TypeScript** – Backend type safety.
- **PostgreSQL** – Relational database.
- **node-postgres (pg)** – Database connectivity and raw SQL queries.
- **JWT (JSON Web Tokens)** – Authentication.
- **bcrypt** – Password hashing.

### Deployment & Tools
- **Supabase** – PostgreSQL database hosting.
- **Render** – Backend API hosting.
- **Vercel** – Frontend deployment target.
- **Git & GitHub** – Version control.

## 🏗️ Project Structure

```text
tailorflow/
│
├── backend/
│   ├── src/
│   │   ├── config/
│   │   ├── controllers/
│   │   ├── middleware/
│   │   ├── routes/
│   │   ├── services/
│   │   ├── utils/
│   │   └── server.ts
│   │
│   ├── migrations/
│   ├── certs/
│   ├── package.json
│   └── tsconfig.json
│
├── frontend/
│   ├── src/
│   │   ├── assets/
│   │   ├── components/
│   │   ├── contexts/
│   │   ├── features/
│   │   ├── hooks/
│   │   ├── layouts/
│   │   ├── pages/
│   │   ├── services/
│   │   ├── types/
│   │   └── main.tsx
│   │
│   ├── public/
│   ├── package.json
│   └── vite.config.ts
│
└── README.md
```

## ⚙️ Getting Started

Follow these instructions to run TailorFlow locally.

### Prerequisites

Make sure you have the following installed:

- Node.js (LTS version recommended)
- npm
- Git
- PostgreSQL database or a Supabase PostgreSQL instance

### 1. Clone the Repository

```bash
git clone https://github.com/Suman-Limbu/tailorflow.git
```

Navigate into the project:

```bash
cd tailorflow
```

### 2. Backend Setup

Navigate to the backend directory:

```bash
cd backend
```

Install dependencies:

```bash
npm install
```

Create a `.env` file inside the backend directory.

Configure the following environment variables:

```env
PORT=5000

DATABASE_URL=your_postgresql_connection_string

CORS_ORIGIN=http://localhost:5173

JWT_SECRET=your_secure_jwt_secret

JWT_EXPIRES_IN=your_token_expiry
```

Run database migrations:

```bash
npm run migrate
```

Start the backend development server:

```bash
npm run dev
```

The backend API will be available at:

```text
http://localhost:5000
```

### 3. Frontend Setup

Open another terminal and navigate to the frontend directory:

```bash
cd tailorflow/frontend
```

Install dependencies:

```bash
npm install
```

Start the frontend development server:

```bash
npm run dev
```

The frontend will be available at:

```text
http://localhost:5173
```

## 🔑 User Roles

TailorFlow implements role-based access control with three primary user roles.

| Role | Responsibilities |
|---|---|
| Admin | Manage customers, staff, orders, assignments, and shop operations. |
| Tailor | View assigned orders and manage production progress. |
| Customer | View personal information, orders, and order progress. |

## 🔌 API Structure

The backend exposes RESTful API endpoints organized by functionality.

| Module | Base Endpoint |
|---|---|
| Authentication | `/api/auth` |
| Customers | `/api/customers` |
| Orders | `/api/orders` |
| Customer Orders | `/api/customer/orders` |
| Staff Management | `/api/staff` |
| Dashboard | `/api/dashboard` |
| Notifications | `/api/notifications` |

All protected endpoints use authentication and role-based authorization where required.

## 🗄️ Database

TailorFlow uses PostgreSQL as its primary relational database.

The backend communicates with PostgreSQL using the `pg` package and parameterized SQL queries.

Database changes are maintained through SQL migration files to keep the database structure consistent across development and production environments.

## 🔒 Security

- JWT-based authentication.
- Password hashing with bcrypt.
- Role-based authorization.
- Protected API endpoints.
- Parameterized SQL queries to prevent SQL injection.
- Server-side validation and access control.
- Environment variables for sensitive configuration.

## 🚀 Deployment

The application uses the following deployment architecture:

| Component | Platform |
|---|---|
| Frontend | Vercel |
| Backend | Render |
| Database | Supabase PostgreSQL |

The backend uses environment-specific configuration for database connectivity, authentication, and CORS settings.

## 🎯 Project Objectives

- Digitize traditional tailoring shop operations.
- Reduce manual paperwork and record-keeping errors.
- Simplify customer and measurement management.
- Improve order tracking and production monitoring.
- Make tailor assignments easier to manage.
- Provide customers with better visibility into their orders.
- Create a centralized and organized tailoring management platform.

## 🔮 Future Improvements

- Online payment integration.
- Automated SMS and email notifications.
- Advanced sales and revenue reports.
- Invoice generation and downloadable receipts.
- More detailed production analytics.
- Customer feedback and review system.

## 👨‍💻 Developers

**TailorFlow Development Team**

- **Suman Limbu**
- **Biswash Limbu**

---

*TailorFlow – Making tailoring shop management smarter, simpler, and more organized.*