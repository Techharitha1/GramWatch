# GramWatch
### Track Public Works. Verify Progress. Raise Your Voice.

GramWatch is a voice-first civic transparency platform designed to help rural communities monitor public works, report infrastructure problems and improve accountability at the Gram Panchayat level.

It connects citizens and local officers through a shared platform where public works progress, citizen complaints, field inspections and corrective actions can be tracked.

---

## The Problem

Citizens often have limited access to clear information about public infrastructure projects in their villages.

This can make it difficult to:

- Know which public works have been sanctioned.
- Understand project budgets and expenditure.
- Track the actual progress of ongoing works.
- Report incomplete or poor-quality infrastructure.
- Follow up on complaints and corrective actions.

## Our Solution

GramWatch provides a common digital platform for citizens and officers.

Citizens can explore public works, report civic issues using voice or text, and track complaints.

Officers can review complaints, record inspection findings, update complaint statuses and maintain project accountability records.

## Key Features

### Citizen Portal

- Explore public works and project details.
- View sanctioned budgets, expenditure and progress.
- Discover project milestones and activity updates.
- Submit civic complaints without requiring citizen registration.
- Report issues using voice or text.
- Submit complaints in English, Telugu and Hindi.
- Track submitted complaints and their status.
- Link complaints to relevant public works projects.

### Officer Portal

- Secure officer login using employee credentials.
- View and manage citizen complaints.
- Review complaints linked to public works.
- Update complaint status and record action notes.
- Record field inspections and observations.
- Document recommended corrective actions.
- View project-level accountability information.

### Voice-First Experience

- Browser-based speech recognition.
- Designed for multilingual civic reporting.
- Supports voice and typed complaint input.
- Does not require storing raw audio recordings.

Voice recognition availability depends on browser and language support.

### Accountability

- Project progress and expenditure visibility.
- Citizen complaint records.
- Officer inspection records.
- Corrective action tracking.
- Project-level activity history.

Citizen-reported allegations and officer inspection findings are represented separately.

---

## Screenshots

### 1. GramWatch Homepage
![GramWatch Homepage](homepage.jpg)

### 2. Citizen Portal
![Citizen Home](citizen-home.jpg)

### 3. Public Works
![Public Works](public-works.jpg)

### 4. Report a Problem
![Report a Problem](report-problem.jpg)

### 5. Track Complaint
![Track Complaint](track-complaint.jpg)

### 6. Officer Dashboard
![Officer Dashboard](Officer%20Dashboard.jpg)

---

## Technology Stack

| Layer | Technologies |
|---|---|
| Frontend | React, TypeScript, Vite |
| Backend | Node.js, Express, TypeScript |
| Database | PostgreSQL |
| Voice Input | Web Speech API |
| Containers | Docker, Docker Compose |

## Application Architecture

```text
             CITIZENS
                 |
                 v
          CITIZEN PORTAL
                 |
                 v
          EXPRESS BACKEND
                 |
                 v
             POSTGRESQL
                 ^
                 |
          EXPRESS BACKEND
                 ^
                 |
          OFFICER PORTAL
                 ^
                 |
              OFFICERS
```

Both portals use the same backend services and database to access relevant public works and accountability information.

## Project Structure

```text
GramWatch/
|
|-- backend/
|   |-- migrations/
|   |-- src/
|   |-- Dockerfile
|   |-- package.json
|   |-- .env.example
|
|-- frontend/
|   |-- public/
|   |-- src/
|   |-- Dockerfile
|   |-- package.json
|
|-- docker-compose.yml
|-- .gitignore
|-- README.md
```

## Run Locally Using Docker

### Prerequisites

- Docker Desktop
- Docker Compose
- Git

### 1. Clone the repository

```bash
git clone https://github.com/Techharitha1/GramWatch.git
```

### 2. Open the project directory

```bash
cd GramWatch
```

### 3. Configure environment variables

Review the backend environment example:

```text
backend/.env.example
```

Configure the required environment variables according to the project's Docker Compose configuration. Never commit real passwords, database credentials or secret keys.

### 4. Start the application

```bash
docker compose up --build
```

Docker Compose builds and starts the application services.

### 5. Access the application

**Frontend:**
```text
http://localhost:5173
```

**Citizen Portal:**
```text
http://localhost:5173/citizen
```

**Officer Portal:**
```text
http://localhost:5173/official
```

**Backend Health Check:**
```text
http://localhost:5000/api/health
```

### 6. Check running containers

```bash
docker compose ps
```

### 7. Stop the application

Press `Ctrl + C` in the terminal running Docker Compose.

Or run:

```bash
docker compose down
```

This stops the containers without requesting deletion of persistent database volumes.

---

## Demo Environment

The repository includes demonstration public works and sample project information to help evaluate the application.

Demo records are simulated and are intended for demonstration purposes. They do not represent verified government project records or live government-system integrations.

---

## Project Vision

GramWatch aims to make public infrastructure information more accessible, encourage citizen participation and strengthen accountability in local governance.

**Better information. Stronger participation. Greater accountability.**

---

## Repository

GitHub: https://github.com/Techharitha1/GramWatch

Built for the Wispr Flow Hackathon.
