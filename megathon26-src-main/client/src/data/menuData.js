export const menuData = [
  {
    id: "m1",
    category: "starters",
    price: 240,
    spiceLevel: "Medium",
    spiceRating: 2,
    isVeg: true,
    isJain: false,
    isNutFree: true,
    isGlutenFree: true,
    name: {
      en: "Paneer Tikka",
      te: "పనీర్ టిక్కా",
      hi: "पनीर टिक्का"
    },
    description: {
      en: "Cottage cheese marinated in spiced yogurt and grilled in a clay tandoor oven.",
      te: "మసాలా పెరుగులో నానబెట్టి తందూర్‌లో కాల్చిన పనీర్ ముక్కలు.",
      hi: "मसालेदार दही में मैरीनेट किया हुआ और तंदूर में ग्रिल किया हुआ कॉटेज पनीर।"
    },
    simpleExplanation: {
      en: "Soft grilled cheese cubes with medium Indian spices. High protein, nut-free.",
      te: "మధ్యస్థ మసాలాతో కాల్చిన మెత్తని పనీర్. నట్స్ లేవు.",
      hi: "मध्यम मसालों के साथ ग्रिल किया हुआ सॉफ्ट पनीर। इसमें नट नहीं हैं।"
    },
    ingredients: ["Paneer", "Yogurt", "Kashmiri Chili", "Garam Masala", "Bell Peppers"],
    calories: "320 kcal",
    prepTime: "15 mins"
  },
  {
    id: "m2",
    category: "starters",
    price: 180,
    spiceLevel: "Mild",
    spiceRating: 1,
    isVeg: true,
    isJain: true,
    isNutFree: true,
    isGlutenFree: false,
    name: {
      en: "Jain Vegetable Cutlet",
      te: "జైన్ వెజిటబుల్ కట్లెట్",
      hi: "जैन वेजिटेबल कटलेट"
    },
    description: {
      en: "Crispy pan-fried vegetable patties made without onion, garlic, or root tubers.",
      te: "ఉల్లిపాయ, వెల్లుల్లి లేదా దుంపలు లేకుండా చేసిన కరకరలాడే వెజ్ కట్లెట్.",
      hi: "बिना प्याज, लहसुन या कंदमूल के बनी कुरकुरी सब्जी की टिकिया।"
    },
    simpleExplanation: {
      en: "Crispy vegetable snack suitable for Jain diet. No onion or garlic.",
      te: "జైన్ ఆహారానికి తగిన కరకరలాడే స్నాక్. ఉల్లిపాయ మరియు వెల్లుల్లి లేదు.",
      hi: "जैन आहार के लिए उपयुक्त क्रिस्पी स्नैक। प्याज या लहसुन नहीं है।"
    },
    ingredients: ["Raw Banana", "Green Peas", "Coriander", "Cumin", "Breadcrumbs"],
    calories: "210 kcal",
    prepTime: "12 mins"
  },
  {
    id: "m3",
    category: "mains",
    price: 320,
    spiceLevel: "Spicy",
    spiceRating: 3,
    isVeg: true,
    isJain: false,
    isNutFree: false,
    isGlutenFree: true,
    name: {
      en: "Paneer Butter Masala",
      te: "పనీర్ బటర్ మసాలా",
      hi: "पनीर बटर मसाला"
    },
    description: {
      en: "Rich and creamy tomato gravy with tender paneer cubes, butter, and cashew paste.",
      te: "వెన్న మరియు జీడిపప్పు పేస్ట్‌తో చేసిన చిక్కని టొమాటో గ్రేవీ పనీర్.",
      hi: "मलाईदार टमाटर ग्रेवी में पनीर, मक्खन और काजू का पेस्ट।"
    },
    simpleExplanation: {
      en: "Creamy, rich tomato paneer curry. CONTAINS CASHEW NUTS and butter.",
      te: "క్రీమీ టొమాటో పనీర్ కూర. జీడిపప్పు నట్స్ కలిగి ఉంటుంది.",
      hi: "मलाईदार टमाटर पनीर करी। इसमें काजू (नट्स) और मक्खन है।"
    },
    ingredients: ["Paneer", "Tomatoes", "Cashew Paste", "Butter", "Fresh Cream", "Kasuri Methi"],
    calories: "450 kcal",
    prepTime: "20 mins"
  },
  {
    id: "m4",
    category: "mains",
    price: 360,
    spiceLevel: "Spicy",
    spiceRating: 4,
    isVeg: true,
    isJain: false,
    isNutFree: true,
    isGlutenFree: true,
    name: {
      en: "Hyderabadi Veg Dum Biryani",
      te: "హైదరాబాదీ వెజ్ దమ్ బిర్యానీ",
      hi: "हैदराबादी वेज दम बिरयानी"
    },
    description: {
      en: "Fragrant basmati rice layered with spiced vegetables, saffron, and fried onions, cooked in traditional dum style.",
      te: "సువాసనగల బాస్మతీ బియ్యం మరియు మసాలా కూరగాయలతో దమ్ స్టైల్‌లో చేసిన బిర్యానీ.",
      hi: "मसालेदार सब्जियों, केसर और तली हुई प्याज के साथ पकी खुशबूदार बासमती चावल की दम बिरयानी।"
    },
    simpleExplanation: {
      en: "Aromatic spicy rice dish with vegetables and saffron. Authentic Hyderabadi flavor.",
      te: "కూరగాయలు మరియు కుంకుమపువ్వుతో చేసిన కారమైన బిర్యానీ.",
      hi: "सब्जियों और केसर के साथ सुगंधित मसालेदार चावल का व्यंजन।"
    },
    ingredients: ["Basmati Rice", "Mixed Vegetables", "Saffron", "Biryani Spices", "Mint", "Ghee"],
    calories: "480 kcal",
    prepTime: "25 mins"
  },
  {
    id: "m5",
    category: "thali",
    price: 290,
    spiceLevel: "Mild",
    spiceRating: 1,
    isVeg: true,
    isJain: true,
    isNutFree: true,
    isGlutenFree: true,
    name: {
      en: "Jain Special Dal Tadka & Rice",
      te: "జైన్ పప్పు తడ్కా & రైస్",
      hi: "जैन दाल तड़का और चावल"
    },
    description: {
      en: "Yellow lentils tempered with cumin, green chilies, and ghee served with steamed basmati rice.",
      te: "జీలకర్ర మరియు పచ్చిమిర్చితో తాళింపు పెట్టిన కందిపప్పు మరియు అన్నం.",
      hi: "जीरा, हरी मिर्च और घी के साथ तड़का लगाई पीली दाल, बासमती चावल के साथ।"
    },
    simpleExplanation: {
      en: "Gentle yellow lentil soup with rice. 100% Jain (no garlic, onion, or root veg). Nut-free.",
      te: "సాధువైన పప్పు మరియు అన్నం. 100% జైన్ ఆహారం. నట్స్ లేవు.",
      hi: "चावल के साथ हल्की पीली दाल। 100% जैन (बिना लहसुन, प्याज)। नट-मुक्त।"
    },
    ingredients: ["Toor Dal", "Steamed Basmati Rice", "Cumin", "Ghee", "Turmeric", "Green Chili"],
    calories: "380 kcal",
    prepTime: "15 mins"
  },
  {
    id: "m6",
    category: "starters",
    price: 150,
    spiceLevel: "Mild",
    spiceRating: 1,
    isVeg: true,
    isJain: false,
    isNutFree: true,
    isGlutenFree: true,
    name: {
      en: "Masala Dosa with Chutneys",
      te: "మసాలా దోస మరియు చట్నీలు",
      hi: "मसाला डोसा चटनी के साथ"
    },
    description: {
      en: "Crispy fermented rice crepe stuffed with spiced potato mash, served with coconut chutney and sambar.",
      te: "ఆలగడ్డ మసాలా నింపిన కరకరలాడే దోస, కొబ్బరి చట్నీ మరియు సాంబార్‌తో.",
      hi: "मसालेदार आलू के साथ कुरकुरा डोसा, नारियल की चटनी और सांभर के साथ परोसा जाता है।"
    },
    simpleExplanation: {
      en: "Crispy South Indian rice crepe with potato filling. Mild spice, fast to digest.",
      te: "ఆలూ నింపిన కరకరలాడే సౌత్ ఇండియన్ దోస. తక్కువ కారం.",
      hi: "आलू के साथ दक्षिण भारतीय क्रिस्पी डोसा। हल्का मसाला।"
    },
    ingredients: ["Rice Batter", "Potato Mash", "Mustard Seeds", "Curry Leaves", "Coconut Chutney", "Sambar"],
    calories: "310 kcal",
    prepTime: "10 mins"
  },
  {
    id: "m7",
    category: "desserts",
    price: 120,
    spiceLevel: "Mild",
    spiceRating: 0,
    isVeg: true,
    isJain: true,
    isNutFree: false,
    isGlutenFree: false,
    name: {
      en: "Gulab Jamun (2 pcs)",
      te: "గులాబ్ జామూన్ (2 ముక్కలు)",
      hi: "गुलाब जामुन (2 पीस)"
    },
    description: {
      en: "Soft milk-solid dumplings fried golden and soaked in cardamom-infused rose sugar syrup.",
      te: "యాలకుల సువాసనగల చక్కర పాకంలో నానబెట్టిన మెత్తని గులాబ్ జామూన్లు.",
      hi: "इलायची के गुलाब चीनी की चाशनी में डूबे हुए नरम गुलाब जामुन।"
    },
    simpleExplanation: {
      en: "Warm sweet dessert dumplings in rose syrup. Garnish contains pistachio nuts.",
      te: "తీపి గులాబ్ జామూన్. పిస్తా నట్స్ ఉంటాయి.",
      hi: "मीठा मिठाई का व्यंजन। पिस्ता नट्स शामिल हो सकते हैं।"
    },
    ingredients: ["Khoya / Milk Solids", "Sugar Syrup", "Cardamom", "Rose Water", "Pistachios"],
    calories: "290 kcal",
    prepTime: "5 mins"
  },
  {
    id: "m8",
    category: "desserts",
    price: 90,
    spiceLevel: "Mild",
    spiceRating: 0,
    isVeg: true,
    isJain: true,
    isNutFree: true,
    isGlutenFree: true,
    name: {
      en: "Fresh Mango Lassi",
      te: "ఫ్రెష్ మ్యాంగో లస్సీ",
      hi: "ताजा आम की लस्सी"
    },
    description: {
      en: "Chilled yogurt drink blended with sweet Alphonso mango pulp and saffron.",
      te: "మామిడి గుజ్జు మరియు పెరుగుతో చేసిన చల్లని లస్సీ.",
      hi: "मीठे आम के गूदे और केसर के साथ मिलाया हुआ ठंडा दही का पेय।"
    },
    simpleExplanation: {
      en: "Refreshing cold mango yogurt drink. Nut-free, healthy probotic.",
      te: "చల్లని మామిడి పెరుగు పానీయం. నట్స్ లేవు.",
      hi: "ठंडा आम दही का पेय। नट-मुक्त।"
    },
    ingredients: ["Fresh Yogurt", "Mango Pulp", "Sugar", "Cardamom"],
    calories: "220 kcal",
    prepTime: "5 mins"
  }
];

