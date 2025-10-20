# Campus Event Planner - Microservices Implementation
## CSC 591 Software Analysis & Design - Assignment A2

**Student:** Gaurav Sheth (gpsheth)  
**Assignment:** A2 - Implementation of Microservices  
**Date:** September 2025

---

## 📋 Assignment Requirements Satisfaction

This project implements a microservice-based campus event planning system that fully satisfies the A2 assignment requirements:

### ✅ **Requirement 1: At least 3 microservices**
**We have 4 independent microservices:**

1. **Event Service** (`localhost:3001`) - Manages events
2. **User-RSVP Service** (`localhost:3003`) - Manages users and RSVPs  
3. **Notification Service** (`localhost:3002`) - Handles notifications
4. **Main Campus Event Planner** (`localhost:3000`) - API Gateway & shared services

### ✅ **Requirement 2: Microservices communicate with each other**
**Inter-service HTTP communication examples:**

- **Event → RSVP:** `GET /events/:id/rsvps` (get attendees for notifications)
- **Event → Notification:** `POST /notify/event` (notify users about changes)
- **RSVP → Event:** `GET /events/:id` (get event details for RSVP)
- **RSVP → Notification:** `POST /notify/rsvp` (send RSVP confirmations)

### ✅ **Requirement 3: Consistency with A1 User Stories**

**From A1 User Stories → A2 Implementation:**

| **A1 User Story** | **A2 Implementation** |
|-------------------|----------------------|
| "Browse upcoming events" | `GET /events` |
| "RSVP to events" | `POST /events/:id/rsvp` |
| "Get reminders" | Notification Service with event updates |
| "Create and edit events" | `POST /events`, `PUT /events/:id` |
| "See list of RSVPs" | `GET /events/:id/rsvps` |
| "Review and remove events" | `PATCH /events/:id/status` (Admin) |

### ✅ **Requirement 4: API Design matches A1**
All endpoints from A1 OpenAPI specification are implemented with proper REST conventions.

---

## 🏗️ System Architecture

### **Service Boundaries & Data Ownership**
```
┌─────────────────┐    ┌─────────────────┐    ┌─────────────────┐
│  Event Service  │    │User-RSVP Service│    │ Notification Svc│
│                 │    │                 │    │                 │
│ • events        │    │ • users         │    │ • notifications │
│   collection    │    │ • rsvps         │    │   collection    │
│                 │    │   collections   │    │                 │
└─────────────────┘    └─────────────────┘    └─────────────────┘
         │                       │                       │
         └───────────── HTTP Communication ──────────────┘
```

### **Business Capabilities Implemented**
1. **Event Management** - Create, read, update, delete events
2. **User & RSVP Management** - User registration and event attendance tracking  
3. **Notification System** - Automated notifications for event changes and RSVPs

---

## 🔄 Service Communication Flows

### **Scenario 1: Student RSVPs to Event**
```
Student → POST /events/:id/rsvp (RSVP Service)
   ↓
RSVP Service → GET /events/:id (Event Service) [get event details]
   ↓  
RSVP Service → POST /notify/rsvp (Notification Service) [send confirmation]
```

### **Scenario 2: Organizer Updates Event**
```
Organizer → PUT /events/:id (Event Service)
   ↓
Event Service → GET /events/:id/rsvps (RSVP Service) [get attendees]
   ↓
Event Service → POST /notify/event (Notification Service) [notify users]
```

### **Scenario 3: Admin Approves Event**
```
Admin → PATCH /events/:id/status (Event Service)
   ↓
Event Service → POST /notify (Notification Service) [notify organizer]
```

---

## 🛠️ Technology Stack

- **Framework:** NestJS (Node.js + TypeScript)
- **Database:** MongoDB (with native MongoDB client)
- **Communication:** HTTP/REST APIs
- **Architecture:** Microservices with service-to-service communication
- **Port Configuration:** Each service on different ports for independence

---

## 📁 Project Structure

```
campus-event-planner/
├── apps/
│   ├── campus-event-planner/     # Main app (port 3000)
│   │   └── src/services/
│   │       └── mongo.service.ts  # Shared MongoDB service
│   ├── event/                    # Event Service (port 3001)
│   │   └── src/
│   │       ├── event.controller.ts
│   │       ├── event.service.ts
│   │       └── event.module.ts
│   ├── user-rsvp/               # User-RSVP Service (port 3003)
│   │   └── src/
│   │       ├── user.controller.ts
│   │       ├── user.service.ts
│   │       ├── rsvp.controller.ts
│   │       ├── rsvp.service.ts
│   │       └── user-rsvp.module.ts
│   └── notification/            # Notification Service (port 3002)
│       └── src/
│           ├── notification.controller.ts
│           ├── notification.service.ts
│           └── notification.module.ts
├── libs/
│   └── mongo/                   # Shared MongoDB library
│       └── src/mongo.service.ts
├── package.json
└── README.md
```

---

## 🚀 Deployment Instructions

### **Prerequisites**
1. **Node.js** (v16 or higher)
2. **MongoDB** (local installation or MongoDB Atlas)
3. **npm** or **yarn** package manager

### **Step 1: Download and Setup**
```bash
# Download the project (replace with actual download method)
# Unzip A2_GauravSheth.zip
cd campus-event-planner

# Install dependencies
npm install
```

### **Step 2: MongoDB Setup**
```bash
# Option A: Local MongoDB
# Install MongoDB locally and start service
mongod

# Option B: MongoDB Atlas (Cloud)
# Create a free cluster at mongodb.com/atlas
# Get connection string and update environment variables
```

### **Step 3: Environment Configuration**
Create `.env` files or set environment variables:
```bash
# MongoDB Configuration
MONGODB_URI=mongodb://localhost:27017  # or your Atlas connection string
MONGODB_DB_NAME=campus-event-planner
```

### **Step 4: Start All Services**

**Terminal 1: Start Event Service**
```bash
npm run start:event
# Event Service will run on http://localhost:3001
```

**Terminal 2: Start User-RSVP Service**
```bash
npm run start:user-rsvp  
# User-RSVP Service will run on http://localhost:3003
```

**Terminal 3: Start Notification Service**
```bash
npm run start:notification
# Notification Service will run on http://localhost:3002
```

**Terminal 4: Start Main App (Optional)**
```bash
npm run start:dev
# Main app will run on http://localhost:3000
```

### **Step 5: Verify Services**
Check if all services are running:
```bash
# Check Event Service
curl http://localhost:3001/events

# Check User-RSVP Service  
curl http://localhost:3003/users

# Check Notification Service
curl http://localhost:3002/notifications
```

---

## 🧪 Testing the System

### **1. Create Test Users**
```bash
# Create a student
curl -X POST http://localhost:3003/users \
  -H "Content-Type: application/json" \
  -d '{
    "name": "John Student",
    "email": "jstudent@ncsu.edu",
    "studentId": "12345",
    "department": "Computer Science"
  }'

# Create an organizer
curl -X POST http://localhost:3003/users \
  -H "Content-Type: application/json" \
  -d '{
    "name": "Club President", 
    "email": "president@ncsu.edu",
    "department": "Computer Science",
    "role": "organizer"
  }'

# Create an admin
curl -X POST http://localhost:3003/users \
  -H "Content-Type: application/json" \
  -d '{
    "name": "Admin User",
    "email": "admin@ncsu.edu", 
    "role": "admin"
  }'
```

### **2. Create and Manage Events**
```bash
# Create event (organizer)
curl -X POST http://localhost:3001/events \
  -H "Content-Type: application/json" \
  -d '{
    "title": "Campus Tech Conference 2025",
    "description": "Annual technology conference",
    "dateTime": "2025-10-15T14:30:00.000Z",
    "location": "Hunt Library Auditorium",
    "organizerId": "[USER_ID_FROM_STEP_1]",
    "category": "Technology",
    "capacity": 200
  }'

# Admin approve event  
curl -X PATCH http://localhost:3001/events/[EVENT_ID]/status \
  -H "Content-Type: application/json" \
  -d '{
    "status": "approved",
    "adminId": "[ADMIN_USER_ID]"
  }'
```

### **3. Test RSVP Flow**
```bash
# Student RSVP to event
curl -X POST http://localhost:3003/events/[EVENT_ID]/rsvp \
  -H "Content-Type: application/json" \
  -d '{
    "userId": "[STUDENT_USER_ID]",
    "status": "attending"
  }'

# Check RSVPs for event
curl http://localhost:3003/events/[EVENT_ID]/rsvps

# Check notifications
curl http://localhost:3002/notifications/user/[USER_ID]
```

---

## 📊 API Endpoints Summary

### **Event Service (localhost:3001)**
| Method | Endpoint | Description | Access |
|--------|----------|-------------|---------|
| GET | `/events` | List all events | Everyone |
| POST | `/events` | Create event | Organizer |
| GET | `/events/:id` | Get event details | Everyone |
| PUT | `/events/:id` | Update event | Organizer (own) + Admin |
| DELETE | `/events/:id` | Delete event | Organizer (own) + Admin |
| PATCH | `/events/:id/status` | Approve/reject event | Admin only |
| GET | `/events/pending` | Get pending events | Admin |

### **User-RSVP Service (localhost:3003)**
| Method | Endpoint | Description | Access |
|--------|----------|-------------|---------|
| POST | `/users` | Create user | Everyone |
| GET | `/users/:id` | Get user details | Everyone |
| POST | `/events/:id/rsvp` | RSVP to event | Students + Organizers |
| GET | `/events/:id/rsvps` | Get event RSVPs | Everyone |

### **Notification Service (localhost:3002)**
| Method | Endpoint | Description | Access |
|--------|----------|-------------|---------|
| POST | `/notify` | Send notification | Internal |
| GET | `/notifications` | List notifications | Everyone |
| GET | `/notifications/user/:id` | User notifications | Everyone |
| POST | `/notify/event` | Bulk event notifications | Internal |

---

## 🎯 Key Microservice Principles Demonstrated

1. **Single Responsibility:** Each service owns specific business capability
2. **Data Ownership:** Each service has its own MongoDB collections
3. **Service Independence:** Services can be deployed/scaled separately  
4. **HTTP Communication:** No shared databases, only REST API calls
5. **Fault Tolerance:** Services continue working if others fail
6. **Technology Freedom:** Each service could use different tech stack

---

## 📝 Notes for TA Evaluation

### **Architecture Highlights:**
- **True microservices:** Independent services with separate data stores
- **Clean boundaries:** Event, User/RSVP, and Notification contexts are well-separated
- **Communication patterns:** Services communicate only via HTTP APIs
- **Role-based access:** Students, organizers, and admins have appropriate permissions

### **Demo Scenarios:**
1. **Student Journey:** Browse events → RSVP → Receive confirmation notification
2. **Organizer Journey:** Create event → Update event → See RSVPs → Receive admin decision
3. **Admin Journey:** Review pending events → Approve/reject → Users get notified

### **Service Communication Examples:**
- When event is updated → Event service calls RSVP service to get attendees → calls Notification service to alert users
- When RSVP is made → RSVP service calls Event service for details → calls Notification service for confirmation

This implementation demonstrates a complete microservice architecture that successfully separates concerns, maintains data independence, and enables service-to-service communication as required by the assignment.
