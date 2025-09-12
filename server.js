const express = require('express');
const cors = require('cors');
const multer = require('multer');
const OpenAI = require('openai');
require('dotenv').config();

const app = express();
const port = process.env.PORT || 3000;

app.use(cors());
app.use(express.json({ limit: '10mb' }));
app.use(express.static('public'));

const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY,
});

const storage = multer.memoryStorage();
const upload = multer({ storage: storage });

app.get('/', (req, res) => {
  res.sendFile(__dirname + '/public/index.html');
});

app.post('/analyze-frame', async (req, res) => {
  try {
    const { image } = req.body;
    
    if (!image) {
      return res.status(400).json({ error: 'No image data provided' });
    }

    if (!process.env.OPENAI_API_KEY) {
      return res.status(500).json({ error: 'OpenAI API key not configured' });
    }

    const base64Image = image.replace(/^data:image\/[a-z]+;base64,/, '');

    const response = await openai.chat.completions.create({
      model: "gpt-4-vision-preview",
      messages: [
        {
          role: "user",
          content: [
            {
              type: "text",
              text: `Analyze this image for water consumption tracking in a shopping environment. 

Focus specifically on:
1. Water bottles (count, size, brand if visible, full/empty status)
2. People drinking water or other beverages
3. Cups, glasses, or other drink containers
4. Water refill stations or fountains in use
5. Any hydration-related activities

Provide your response as valid JSON with this exact structure:
{
  "waterBottles": {
    "count": number,
    "sizes": ["small", "medium", "large"],
    "brands": ["brand names if visible"],
    "status": ["full", "half", "empty"]
  },
  "drinkingActivity": {
    "peopleCount": number,
    "drinkingAction": boolean,
    "estimatedVolumeML": number
  },
  "containers": {
    "cups": number,
    "glasses": number,
    "other": number
  },
  "refillActivity": {
    "detected": boolean,
    "location": "description"
  },
  "summary": "brief description of hydration activity",
  "confidence": number between 0-100
}`
            },
            {
              type: "image_url",
              image_url: {
                url: `data:image/jpeg;base64,${base64Image}`
              }
            }
          ]
        }
      ],
      max_tokens: 500
    });

    let analysisData;
    const rawAnalysis = response.choices[0].message.content;
    
    try {
      // Try to parse as JSON first
      analysisData = JSON.parse(rawAnalysis);
    } catch (parseError) {
      // If JSON parsing fails, create a fallback structure
      console.log('Failed to parse JSON, using fallback:', parseError);
      analysisData = {
        waterBottles: { count: 0, sizes: [], brands: [], status: [] },
        drinkingActivity: { peopleCount: 0, drinkingAction: false, estimatedVolumeML: 0 },
        containers: { cups: 0, glasses: 0, other: 0 },
        refillActivity: { detected: false, location: "" },
        summary: rawAnalysis.substring(0, 200) + "...",
        confidence: 50
      };
    }
    
    res.json({ 
      success: true, 
      data: analysisData,
      rawAnalysis: rawAnalysis,
      timestamp: new Date().toISOString()
    });

  } catch (error) {
    console.error('Error analyzing frame:', error);
    res.status(500).json({ 
      error: 'Failed to analyze frame', 
      details: error.message 
    });
  }
});

app.listen(port, () => {
  console.log(`AI Scanner server running at http://localhost:${port}`);
  console.log('Make sure to set your OPENAI_API_KEY in the .env file');
});