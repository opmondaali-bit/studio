# **App Name**: OpenRouter ChatWave

## Core Features:

- Model Fetching: Fetch a list of available models from the OpenRouter API using the provided API key.
- Model Selection: Allow the user to select a model from the fetched list.
- Chat Interface: Provide a chat interface for users to interact with the selected AI model.
- Streaming Responses: Support streaming responses from the AI model to display real-time text generation.
- Chat History: Locally store and display the chat history for the user.
- API Key Configuration: Allow the user to enter and store their OpenRouter.ai API key for authentication, which will be stored using browser's local storage for subsequent use.
- Error Handling: Implement basic error handling for API requests and display appropriate messages.

## Style Guidelines:

- Primary color: Soft mossy green (#A8BA9A), nodding to modern tech and freshness.
- Background color: Dark, desaturated grey-green (#2A362E), creating a glassy dark theme.
- Accent color: Light, contrasting yellowish-green (#D7E6A7), drawing the eye and signifying AI presence.
- Font pairing: 'Space Grotesk' (sans-serif) for headers and 'Inter' (sans-serif) for body text to ensure clarity and a contemporary feel.
- Use minimalist icons for actions like 'Send', 'Clear Chat', and 'Toggle Stream'.
- Two-panel layout with a left panel for model selection and a right panel for the chat interface. Ensure mobile-responsiveness with Tailwind CSS.
- Implement smooth transitions and subtle animations for UI elements. Add a subtle blur effect to the background for a glassy appearance.