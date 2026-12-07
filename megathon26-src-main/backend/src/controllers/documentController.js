import { bhashiniService } from '../services/bhashiniService.js';
import { geminiService } from '../services/geminiService.js';

export const uploadAndProcessOCR = async (req, res, next) => {
  try {
    if (!req.file) {
      return res.status(400).json({
        success: false,
        message: 'No image file uploaded. Please upload a JPG or PNG file (under 5MB).'
      });
    }

    const { buffer, originalname, mimetype, size } = req.file;

    // Validate size (< 5MB)
    if (size > 5 * 1024 * 1024) {
      return res.status(400).json({
        success: false,
        message: 'File size exceeds maximum limit of 5MB.'
      });
    }

    // Validate format
    if (!['image/jpeg', 'image/jpg', 'image/png'].includes(mimetype.toLowerCase())) {
      return res.status(400).json({
        success: false,
        message: 'Unsupported format. Only JPG and PNG image files are supported for OCR.'
      });
    }

    const targetLang = req.body.language || req.query.language || 'en';
    console.log(`[DOCUMENT OCR] Processing file '${originalname}' (${(size / 1024).toFixed(1)} KB) for target language '${targetLang}'...`);
    const ocrResult = await bhashiniService.performOCR({
      fileBuffer: buffer,
      fileName: originalname,
      mimeType: mimetype,
      targetLang
    });

    if (ocrResult.success && ocrResult.decodedText) {
      return res.json({
        success: true,
        isRealOCR: true,
        fileName: originalname,
        targetLanguage: targetLang,
        extractedText: ocrResult.decodedText,
        rawOcrText: ocrResult.rawOcrText,
        wasTranslated: ocrResult.wasTranslated,
        rawResponse: ocrResult.rawResponse
      });
    }

    // Multilingual Fallback sample text if Bhashini OCR endpoint is unavailable or empty result
    const fallbackMenus = {
      en: `HYDERABAD ACCESSIBLE DINING MENU

1. PANEER BUTTER MASALA - ₹280
Rich tomato gravy with fresh paneer cubes and mild spices.
Allergens: Dairy, Cashews (Nut Allergy Warning).
Dietary Tag: Vegetarian.

2. DAL TADKA - ₹190
Yellow lentils tempered with cumin, garlic, and ghee.
Allergens: Ghee (Dairy).
Dietary Tag: Vegetarian, Nut-Free, Jain Option Available.

3. VEG HYDERABADI BIRYANI - ₹360
Fragrant Basmati rice cooked with saffron, vegetables, and aromatic spices.
Allergens: None.
Dietary Tag: Vegetarian, Spicy.

4. MASALA DOSA - ₹140
Crispy rice crepe filled with spiced potato masala, served with coconut chutney.
Allergens: Coconut, Mustard seeds.
Dietary Tag: Vegetarian, Gluten-Free.`,

      hi: `हैदराबाद सुगम भोजन मेनू

1. पनीर बटर मसाला - ₹280
ताजा पनीर क्यूब्स और हल्के मसालों के साथ समृद्ध टमाटर की ग्रेवी।
एलर्जी: डेयरी, काजू (नट एलर्जी चेतावनी)।
आहार टैग: शाकाहारी।

2. दाल तड़का - ₹190
जीरा, लहसुन और घी से तड़का लगाई गई पीली दाल।
एलर्जी: घी (डेयरी)।
आहार टैग: शाकाहारी, नट-फ्री, जैन विकल्प उपलब्ध।

3. वेज हैदराबादी बिरयानी - ₹360
केसर, सब्जियों और सुगंधित मसालों के साथ पकाया गया बासमती चावल।
एलर्जी: कोई नहीं।
आहार टैग: शाकाहारी, मसालेदार।

4. मसाला डोसा - ₹140
आलू मसाले से भरा कुरकुरा डोसा, नारियल चटनी के साथ परोसा जाता है।
एलर्जी: नारियल, राई।
आहार टैग: शाकाहारी, लस-मुक्त।`,

      te: `హైదరాబాద్ యాక్సెస్ చేయగల డైనింగ్ మెనూ

1. పనీర్ బటర్ మసాలా - ₹280
తాజా పనీర్ ముక్కలు మరియు లేత మసాలాలతో రిచ్ టమాటో గ్రేవీ.
అలర్జీలు: డెయిరీ, జీడిపప్పు.
ఆహార ట్యాగ్: శాకాహారం.

2. దాల్ తడ్కా - ₹190
జీలకర్ర, వెల్లుల్లి మరియు నెయ్యితో తాలింపు వేసిన పప్పు.
అలర్జీలు: నెయ్యి (డెయిరీ).
ఆహార ట్యాగ్: శాకాహారం, నట్-ఫ్రీ, జైన్ ఆప్షన్ అందుబాటులో ఉంది.

3. వెజ్ హైదరాబాదీ బిర్యానీ - ₹360
కుంకుమపువ్వు, కూరగాయలు మరియు సుగంధ ద్రవ్యాలతో వండిన బాస్మతీ బియ్యం.
అలర్జీలు: ఏవీ లేవు.
ఆహార ట్యాగ్: శాకాహారం, స్పైసీ.

4. మసాలా దోశ - ₹140
బంగాళాదుంప మసాలాతో నిండిన క్రంచీ దోశ, కొబ్బరి చట్నీతో వడ్డిస్తారు.
అలర్జీలు: కొబ్బరి, ఆవాలు.
ఆహార ట్యాగ్: శాకాహారం, గ్లూటెన్-ఫ్రీ.`
    };

    const mockExtractedText = fallbackMenus[targetLang] || fallbackMenus.en;

    return res.json({
      success: true,
      isRealOCR: false,
      message: ocrResult.message || 'Bhashini Sandbox OCR returned empty text. Provided fallback document.',
      fileName: originalname,
      targetLanguage: targetLang,
      extractedText: mockExtractedText
    });

  } catch (error) {
    next(error);
  }
};

export const askDocumentQuestion = async (req, res, next) => {
  try {
    const { question, documentText, language = 'en', profile = 'visual' } = req.body;

    if (!question || !question.trim()) {
      return res.status(400).json({
        success: false,
        message: 'Question text is required.'
      });
    }

    const aiResponse = await geminiService.answerQuestion({
      question,
      documentText: documentText || '',
      language,
      profile
    });

    return res.json(aiResponse);
  } catch (error) {
    next(error);
  }
};

