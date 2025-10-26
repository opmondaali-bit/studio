# OpenRouter ChatWave 🌊

Welcome to OpenRouter ChatWave, a sleek, modern, and full-featured AI chat application that lets you converse with any model available on OpenRouter.ai.

Built with Next.js, Tailwind CSS, and shadcn/ui, this application provides a seamless and responsive user experience with a beautiful, animated, glassy dark theme.

![OpenRouter ChatWave Screenshot](https://picsum.photos/seed/chatapp/1200/800?data-ai-hint=app%20screenshot)

## ✨ Features

- **Dynamic Model Selection**: Fetches and displays a complete list of available models from OpenRouter.ai.
- **Secure API Key Handling**: Your OpenRouter API key is stored locally in your browser's `localStorage` and sent directly to the backend proxy, never exposed on the client-side network requests to OpenRouter.
- **Real-time Chat**: Engage in conversations with your chosen AI model.
- **Streaming Support**: Experience real-time, progressive text generation with a toggle to switch between streaming and standard responses.
- **Persistent Chat History**: Your conversation is saved locally, so you can pick up where you left off.
- **Modern UI/UX**:
  - A stunning, animated gradient background with a glassy, blurred panel design.
  - Fully responsive two-panel layout that adapts beautifully to any screen size.
  - Minimalist icons and smooth transitions for a premium feel.
  - Clear loading and error states for a great user experience.
- **Convenient Actions**: Easily clear your chat history, change your API key, or search for specific models.

## 🚀 Tech Stack

- **Framework**: [Next.js](https://nextjs.org/) (App Router)
- **Styling**: [Tailwind CSS](https://tailwindcss.com/)
- **UI Components**: [shadcn/ui](https://ui.shadcn.com/)
- **Icons**: [Lucide React](https://lucide.dev/)
- **Fonts**: Google Fonts (Space Grotesk & Inter)

## 🛠️ Getting Started

Follow these steps to get your local development environment up and running.

### Prerequisites

- [Node.js](https://nodejs.org/en/) (v18 or later)
- [npm](https://www.npmjs.com/)

### Installation & Setup

1.  **Clone the repository:**
    ```bash
    git clone <repository_url>
    cd <repository_directory>
    ```

2.  **Install dependencies:**
    ```bash
    npm install
    ```

3.  **Run the development server:**
    ```bash
    npm run dev
    ```

4.  **Open the application:**
    - Navigate to [http://localhost:9002](http://localhost:9002) in your web browser.
    - You will be prompted to enter your [OpenRouter.ai API Key](https://openrouter.ai/keys).
    - Once the key is entered, the app will fetch the available models, and you can start chatting!

## 🔐 API Key Security

Your API key is a secret, and we treat it that way. Here's how it's handled:
- The key is stored in your browser's `localStorage`.
- When making requests (to fetch models or chat), the key is sent to this application's Next.js backend.
- The backend acts as a secure proxy, forwarding the request to OpenRouter.ai with your key in the `Authorization` header.
- **Your key is never exposed in the browser's network tab for requests made to OpenRouter.ai.**
