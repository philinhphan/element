# 💧 Water Tracker

A live webcam-based water consumption tracking system with OpenAI Vision API integration, designed for shopping environments and hydration monitoring.

## Features

### 🎥 Live Monitoring
- Real-time webcam feed with water consumption detection
- Automatic frame analysis every 5 seconds
- Manual frame capture and analysis
- Multi-panel dashboard interface

### 📊 Water Consumption Analytics
- **Smart Detection**: Identifies water bottles, drinking actions, and refill activities
- **Session Statistics**: Tracks total bottles, people count, estimated consumption volume
- **Real-time Charts**: Live consumption trends and analytics visualization
- **Activity Feed**: Recent hydration events with timestamps

### 🏆 Leaderboard System
- **Live Rankings**: Real-time hydration leaderboard perfect for shopping environments
- **Multiple Categories**: 
  - Top water consumers
  - Most eco-friendly (refills vs. new bottles)
  - Most consistent hydrators
- **Mock Data**: Includes realistic demo data for presentations

### 🎯 Shopping Environment Ready
- Professional dashboard layout optimized for public displays
- Real-time updates perfect for retail environments
- Engaging visual elements to encourage hydration
- Confidence scoring and system status indicators

## Setup

1. **Install Dependencies**
   ```bash
   npm install
   ```

2. **Configure OpenAI API Key**
   - Edit the `.env` file and add your OpenAI API key:
     ```
     OPENAI_API_KEY=sk-your-actual-api-key-here
     ```

3. **Start the Server**
   ```bash
   npm start
   ```
   
   For development with auto-restart:
   ```bash
   npm run dev
   ```

4. **Open in Browser**
   Navigate to `http://localhost:3000`

## Usage

### Basic Operation
1. Click "Start" to activate the camera
2. Use "Scan" for single frame analysis or "Auto (5s)" for continuous monitoring
3. View real-time water consumption data across multiple dashboard panels

### Dashboard Panels
- **Live Feed**: Webcam stream with camera controls
- **Session Stats**: Current session water consumption metrics
- **Consumption Trends**: Interactive charts showing usage over time
- **Hydration Leaderboard**: Live rankings with category switching
- **Analysis Details**: AI confidence scores and system status

### Water Detection
The AI specifically looks for:
- Water bottles (size, brand, full/empty status)
- People drinking water or beverages
- Cups, glasses, and other containers
- Water refill station usage
- Estimated consumption volumes

## API Endpoints

- `GET /` - Serves the main water tracking dashboard
- `POST /analyze-frame` - Accepts webcam frame and returns structured water consumption data

### API Response Format
```json
{
  "success": true,
  "data": {
    "waterBottles": {
      "count": 2,
      "sizes": ["medium", "large"],
      "brands": ["Brand Name"],
      "status": ["full", "half"]
    },
    "drinkingActivity": {
      "peopleCount": 1,
      "drinkingAction": true,
      "estimatedVolumeML": 250
    },
    "summary": "Person drinking from medium water bottle",
    "confidence": 85
  }
}
```

## Future Enhancements

- **Supabase Integration**: Persistent data storage for long-term analytics
- **User Authentication**: Individual user tracking and profiles
- **Advanced Analytics**: Historical trends, peak usage times, and consumption patterns
- **Mobile App**: Companion mobile application for personal tracking

## Requirements

- Node.js 14+ 
- Webcam access
- Valid OpenAI API key with GPT-4 Vision access
- Modern web browser with WebRTC support