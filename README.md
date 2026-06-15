# Harmony

Harmony is a desktop music player that integrates directly with streaming services like YouTube Music, Spotify, and Apple Music inside a seamless, native desktop shell. It features a transparent glassmorphism UI, a real-time reactive audio waveform visualizer powered by system audio loopback, and automatic thematic styling that synchronizes the application window to the currently playing track's album art.

## Features
- **Integrated Streaming**: Quick access to YouTube Music, Spotify, and Apple Music directly within the app.
- **Dynamic Waveform Visualizer**: Captures desktop audio streams to render an immersive, zero-latency reactive visualizer across the background.
- **Adaptive Theming**: Extracts dominant colors from high-resolution album artwork to automatically style the player's gradients and drop shadows.
- **Floating Mini Player**: Snaps to a minimal, draggable UI frame while maintaining full playback controls and audio visualization.
- **Seamless Seeking**: Fully interactive visualizer allows track scrubbing simply by clicking along the waveform.

## Architecture
Originally built using WPF and C#, Harmony was migrated entirely to **Electron** and **Vanilla Javascript** to unlock native browser-level cross-origin image extraction, Web Audio API analysis, and sandboxed webviews for third-party media players. 

## License
MIT License
