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

// Water footprint database for different products (liters per kg)
const WATER_FOOTPRINT_DATABASE = {
  // Fruits
  'apple': 822,
  'banana': 790,
  'orange': 560,
  'avocado': 1981,
  'strawberry': 347,
  'grape': 608,
  'lemon': 642,
  'watermelon': 235,
  
  // Vegetables
  'tomato': 214,
  'potato': 287,
  'carrot': 131,
  'broccoli': 548,
  'lettuce': 237,
  'onion': 272,
  'bell pepper': 379,
  'cucumber': 353,
  
  // Grains & Legumes
  'rice': 2497,
  'wheat': 1827,
  'corn': 1222,
  'beans': 5053,
  'lentils': 5874,
  'chickpea': 4325,
  
  // Meat & Dairy
  'beef': 15415,
  'pork': 5988,
  'chicken': 4325,
  'lamb': 10412,
  'fish': 3500,
  'cheese': 3178,
  'milk': 1020, // per liter
  'egg': 3265, // per kg (about 18 eggs)
  
  // Nuts & Seeds
  'almond': 16095,
  'walnut': 9280,
  'cashew': 14218,
  'pistachio': 11363,
  
  // Processed foods
  'bread': 1608,
  'pasta': 1849,
  'chocolate': 17196,
  'coffee': 18900, // per kg of coffee beans
  'tea': 8860, // per kg of tea leaves
  
  // Default fallback
  'unknown': 1000
};

function calculateWaterFootprint(products) {
  let totalWaterConsumption = 0;
  const calculations = [];

  for (const product of products) {
    const productName = product.name.toLowerCase();
    const quantity = product.estimatedQuantity || 0.1; // Default to 100g if not specified
    
    // Find the best match in our database
    let waterPerKg = WATER_FOOTPRINT_DATABASE.unknown;
    let matchedProduct = 'unknown';
    
    for (const [key, value] of Object.entries(WATER_FOOTPRINT_DATABASE)) {
      if (productName.includes(key) || key.includes(productName)) {
        waterPerKg = value;
        matchedProduct = key;
        break;
      }
    }
    
    const waterConsumption = waterPerKg * quantity;
    totalWaterConsumption += waterConsumption;
    
    calculations.push({
      product: product.name,
      matchedAs: matchedProduct,
      quantity: quantity,
      waterPerKg: waterPerKg,
      totalWater: waterConsumption
    });
  }

  return {
    totalWaterConsumption: Math.round(totalWaterConsumption),
    calculations: calculations
  };
}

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
      model: "gpt-4.1-mini",
      messages: [
        {
          role: "user",
          content: [
            {
              type: "text",
              text: `Analyze this image to identify food products and estimate their quantities for water footprint calculation.

Focus specifically on identifying:
1. Food products (fruits, vegetables, meat, grains, dairy, etc.)
2. Estimate the quantity/weight of each product in kilograms
3. Provide confidence level for each identification
4. Include any packaging or brands that might help identification

Provide your response as valid JSON with this exact structure:
{
  "products": [
    {
      "name": "product name",
      "category": "fruit/vegetable/meat/grain/dairy/other",
      "estimatedQuantity": number in kg,
      "confidence": number between 0-100,
      "description": "brief description including size, ripeness, packaging"
    }
  ],
  "summary": "brief description of all detected products",
  "totalItems": number,
  "overallConfidence": number between 0-100
}

If no clear food products are visible, return an empty products array but still provide a summary of what you see.`
            },
            {
              type: "image_url",
              image_url: {
                url: `data:image/jpeg;base64,${base64Image}`,
                detail: "high"
              }
            }
          ]
        }
      ],
      max_tokens: 1000
    });

    let analysisData;
    const rawAnalysis = response.choices[0].message.content;
    
    try {
      // Try to parse as JSON first
      analysisData = JSON.parse(rawAnalysis);
      
      // Calculate water footprint if products were detected
      let waterFootprintData = { totalWaterConsumption: 0, calculations: [] };
      if (analysisData.products && analysisData.products.length > 0) {
        waterFootprintData = calculateWaterFootprint(analysisData.products);
      }
      
      // Add water footprint data to the analysis
      analysisData.waterFootprint = waterFootprintData;
      
    } catch (parseError) {
      // If JSON parsing fails, create a fallback structure
      console.log('Failed to parse JSON, using fallback:', parseError);
      analysisData = {
        products: [],
        summary: rawAnalysis.substring(0, 200) + "...",
        totalItems: 0,
        overallConfidence: 50,
        waterFootprint: { totalWaterConsumption: 0, calculations: [] }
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