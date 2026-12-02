
<div align="center">

# HeadshotAI

### Transform everyday selfies into professional portraits.

A modern headshot generation application featuring professional
style customization, asynchronous image processing workflows,
and interactive image comparison.

![React](https://img.shields.io/badge/React-20232A?style=for-the-badge&logo=react&logoColor=61DAFB)
![JavaScript](https://img.shields.io/badge/JavaScript-F7DF1E?style=for-the-badge&logo=javascript&logoColor=black)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-06B6D4?style=for-the-badge&logo=tailwindcss&logoColor=white)
![Vite](https://img.shields.io/badge/Vite-646CFF?style=for-the-badge&logo=vite&logoColor=white)
![React Router](https://img.shields.io/badge/React_Router-CA4245?style=for-the-badge&logo=reactrouter&logoColor=white)

![Status](https://img.shields.io/badge/Status-In_Development-orange)
![Phase](https://img.shields.io/badge/Phase_1-Completed-success)

[Live Demo](https://ai-headshot-generator-amber.vercel.app/) ·
[Features](#key-features) ·
[Architecture](#application-architecture) ·
[Installation](#getting-started)

</div>

---

## Live Application Demo

<div align="center">

![Application Demo](docs/screenshots/demo.gif)

</div>

## About the Project

HeadshotAI is a professional headshot generation application
designed to simplify the process of creating professional
portraits from everyday photographs.

Users can upload a selfie, select a professional category,
customize their preferred appearance, preview the generation
process, and export the resulting image.

The project focuses on scalable frontend architecture,
asynchronous state management, responsive design,
accessibility, and seamless user experience.

> The current version uses a simulated AI generation service.
> Real AI image generation and Cloudinary integration are
> being implemented in Phase 2.

---

## Application Preview

### Landing Page

![Landing Page](docs/screenshots/landing-page.png)

### Image Upload and Customization

| Image Upload | Style Customization |
| :---: | :---: |
| ![Upload](docs/screenshots/upload-page.png) | ![Customize](docs/screenshots/customization-page.png) |

### Generation and Results

| Generation Progress | Headshot Results |
| :---: | :---: |
| ![Generation](docs/screenshots/generation-page.png) | ![Results](docs/screenshots/results-page.png) |

---

## Key Features

### Image Upload

- Drag-and-drop image upload.
- JPG, PNG and WebP support.
- File type and size validation.
- Instant image preview.
- Replace and remove image functionality.

### Professional Style Customization

- LinkedIn professional.
- Software engineer.
- Doctor.
- Executive.
- Lawyer.
- Creative professional.
- Customizable background, outfit and lighting.
- Multiple aspect ratio options.

### Asynchronous Generation Workflow

- Simulated asynchronous image generation.
- Multi-stage generation progress.
- Request cancellation using AbortController.
- Retry and recovery mechanisms.
- Error handling and loading states.

### Image Comparison and Export

- Interactive before-and-after comparison slider.
- Image download functionality.
- Open generated images in a new tab.
- Copy image URL to clipboard.
- Regenerate and edit preferences.

### Performance and User Experience

- Responsive mobile-first interface.
- Route-based lazy loading and code splitting.
- Reusable React components and custom hooks.
- Route guards for workflow navigation.
- Error boundaries and accessibility improvements.

---

## Technology Stack

| Technology | Purpose |
| --- | --- |
| React.js | Component-based frontend |
| JavaScript (ES6+) | Application logic |
| Tailwind CSS | Responsive UI styling |
| Vite | Build tooling |
| React Router | Client-side routing |
| React Dropzone | Image upload interaction |
| Lucide React | Icon system |
| Sonner | Toast notifications |
| AbortController | Request cancellation |
| Git & GitHub | Version control |
| Vercel | Frontend deployment target |

### Phase 2 Technologies

| Technology | Purpose |
| --- | --- |
| Node.js | Backend runtime |
| Express.js | REST API development |
| Cloudinary | Cloud image storage and delivery |
| Multer | Multipart file uploads |
| AI Image API | Reference-based image generation |

---

## Application Architecture

```mermaid
flowchart TD
    A[React Frontend] --> B[Page Components]
    B --> C[Reusable UI Components]
    B --> D[Custom React Hooks]
    D --> E[Generation Service]
    D --> F[Image Export Utilities]
    E --> G[Mock Generation Engine]
    G --> H[Generated Sample Image]
    H --> I[Results Page]
    I --> J[Compare and Export]
```

### Application Workflow

```mermaid
flowchart LR
    A[Upload Selfie] --> B[Customize Style]
    B --> C[Generate Preview]
    C --> D[Compare Images]
    D --> E[Download or Share]
```

### Planned Full-Stack Architecture

```mermaid
flowchart TD
    A[React Frontend] --> B[Express REST API]
    B --> C[Image Validation]
    C --> D[AI Image Generation API]
    D --> E[Cloudinary Storage]
    E --> F[Optimized Image URL]
    F --> A
```

---

## Project Structure

```text
ai-headshot-generator/
├── public/
│   └── images/
├── src/
│   ├── components/
│   │   ├── layout/
│   │   ├── upload/
│   │   ├── customization/
│   │   ├── generation/
│   │   └── results/
│   ├── pages/
│   ├── hooks/
│   │   ├── useImageUpload.js
│   │   ├── useCustomization.js
│   │   ├── useHeadshotGenerator.js
│   │   └── useImageExport.js
│   ├── services/
│   ├── data/
│   ├── utils/
│   ├── App.jsx
│   └── main.jsx
├── docs/
│   └── screenshots/
├── package.json
├── vite.config.js
└── README.md
```

---

## Engineering Highlights

### Modular Component Architecture

Separated page-level components, reusable UI components,
custom hooks, services and utilities to improve
maintainability and separation of concerns.

### Asynchronous State Management

Implemented a reducer-based generation lifecycle to manage
idle, processing, success, failure and cancellation states.

### Request Lifecycle Management

Used AbortController and request identity checks to prevent
outdated asynchronous operations from updating application state.

### Browser Memory Management

Managed image previews using object URLs and cleanup
mechanisms to avoid unnecessary browser memory retention.

### Route Protection

Implemented conditional route guards to prevent users from
accessing customization, generation or results pages
without the required application state.

### Performance Optimization

Implemented lazy loading, route-based code splitting
and optimized component rendering.

### Error Recovery

Designed recoverable error states with retry, cancellation,
navigation and error boundary mechanisms.

---

## Getting Started

### Prerequisites

- Node.js
- npm
- Git

### Installation

Clone the repository:

```bash
git clone https://github.com/rohit1396/ai-headshot-generator.git
```

Navigate to the project:

```bash
cd ai-headshot-generator
```

Install dependencies:

```bash
npm install
```

Start the development server:

```bash
npm run dev
```

Open the local development URL displayed in the terminal.

### Available Scripts

| Command | Description |
| --- | --- |
| npm run dev | Start development server |
| npm run build | Create production build |
| npm run preview | Preview production build |
| npm run lint | Run ESLint checks |

---

## Development Roadmap

### Phase 1 — Frontend Development

- [x] Project setup and landing page
- [x] Drag-and-drop image upload
- [x] Image validation and preview
- [x] Profession and style customization
- [x] Asynchronous mock generation
- [x] Generation progress and error handling
- [x] Before-and-after image comparison
- [x] Download and clipboard functionality
- [x] Responsive design
- [x] Frontend performance optimization

### Phase 2 — Backend and AI Integration

- [ ] Cloudinary API integration
- [ ] Node.js and Express backend
- [ ] Secure image upload endpoints
- [ ] AI image model benchmarking
- [ ] Reference-based AI image generation
- [ ] Dynamic prompt engineering
- [ ] Cloud image storage and optimization
- [ ] API rate limiting and cost management
- [ ] Full-stack deployment

### Future Enhancements

- [ ] User authentication
- [ ] Generation history
- [ ] Multiple headshot variations
- [ ] User dashboard
- [ ] Image quality presets
- [ ] Subscription and credit system

---

## Git Workflow

The project follows a feature-based branching strategy.

```mermaid
flowchart LR
    A[Feature Branch] --> B[Development]
    B --> C[Main]
    C --> D[Production Deployment]
```

- `main` — Stable production code.
- `development` — Integration branch.
- `feature/*` — Individual feature development.

---

## Current Limitations

- The current generation engine uses predefined sample images.
- Real AI-generated portraits are planned for Phase 2.
- Application state is currently maintained in browser memory.
- Authentication and persistent generation history are not
  implemented yet.

---

## Author

**Rohit Gaikwad**

Software Developer | Frontend & Full-Stack Development

[GitHub](https://github.com/rohit1396)

---

<div align="center">

Built with React, Tailwind CSS and a focus on modern
frontend engineering practices.

If you find this project interesting, consider giving it a star.

</div>
