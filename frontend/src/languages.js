import { createContext, useContext } from 'react';

// Native label, navigation, filters, search, article actions and fallback messages.
const rows = {
  en: 'English|All Games|Playbooks|News|All Categories|All Regions|Search games & news...|Read Full Dispatch|All Playbooks & Game News|View More|Back to Home|Share|Sign in|Log out|Prev|Next|Translating articles…|Some articles are only available in English.|Breaking News|Playbook|Genres',
  hi: 'हिन्दी|सभी खेल|गाइड|समाचार|सभी श्रेणियाँ|सभी क्षेत्र|खेल और समाचार खोजें|पूरा लेख पढ़ें|सभी गाइड और खेल समाचार|और देखें|होम पर जाएँ|साझा करें|साइन इन|साइन आउट|पिछला|अगला|लेखों का अनुवाद हो रहा है…|कुछ लेख केवल अंग्रेज़ी में उपलब्ध हैं।|ताज़ा समाचार|गाइड|प्रकार',
  gu: 'ગુજરાતી|બધી રમતો|માર્ગદર્શિકાઓ|સમાચાર|બધી શ્રેણીઓ|બધા પ્રદેશો|રમતો અને સમાચાર શોધો|સંપૂર્ણ લેખ વાંચો|બધી માર્ગદર્શિકાઓ અને રમતગમતના સમાચાર|વધુ જુઓ|મુખ્ય પૃષ્ઠ પર પાછા જાઓ|શેર કરો|લૉગ ઇન|લૉગ આઉટ|પાછલું|આગલું|લેખોનો અનુવાદ થઈ રહ્યો છે…|કેટલાક લેખો ફક્ત અંગ્રેજીમાં ઉપલબ્ધ છે.|તાજા સમાચાર|માર્ગદર્શિકા|પ્રકારો',
  mr: 'मराठी|सर्व खेळ|मार्गदर्शिका|बातम्या|सर्व श्रेणी|सर्व प्रदेश|खेळ आणि बातम्या शोधा|पूर्ण लेख वाचा|सर्व मार्गदर्शिका आणि क्रीडा बातम्या|आणखी पहा|मुख्यपृष्ठावर जा|शेअर करा|प्रवेश करा|बाहेर पडा|मागील|पुढील|भाषांतर सुरू आहे…|काही लेख फक्त इंग्रजीत उपलब्ध आहेत.|ताज्या बातम्या|मार्गदर्शिका|प्रकार',
  bn: 'বাংলা|সব খেলা|গাইড|খবর|সব বিভাগ|সব অঞ্চল|খেলা ও খবর খুঁজুন|পুরো লেখাটি পড়ুন|সব গাইড ও খেলার খবর|আরও দেখুন|হোমে ফিরুন|শেয়ার করুন|লগ ইন|লগ আউট|আগের|পরের|অনুবাদ হচ্ছে…|কিছু লেখা শুধু ইংরেজিতে পাওয়া যায়।|সর্বশেষ খবর|গাইড|ধরন',
  ta: 'தமிழ்|அனைத்து விளையாட்டுகள்|வழிகாட்டிகள்|செய்திகள்|அனைத்து வகைகள்|அனைத்துப் பகுதிகள்|விளையாட்டு மற்றும் செய்திகளைத் தேடுங்கள்|முழுவதும் படிக்கவும்|வழிகாட்டிகள் மற்றும் விளையாட்டுச் செய்திகள்|மேலும் காண்க|முகப்புக்குச் செல்|பகிர்|உள்நுழை|வெளியேறு|முந்தையது|அடுத்தது|மொழிபெயர்க்கப்படுகிறது…|சில கட்டுரைகள் ஆங்கிலத்தில் மட்டுமே உள்ளன.|சமீபத்திய செய்திகள்|வழிகாட்டி|வகைகள்',
  te: 'తెలుగు|అన్ని ఆటలు|మార్గదర్శకాలు|వార్తలు|అన్ని వర్గాలు|అన్ని ప్రాంతాలు|ఆటలు, వార్తలు వెతకండి|పూర్తి కథనం చదవండి|మార్గదర్శకాలు మరియు క్రీడా వార్తలు|మరిన్ని చూడండి|హోమ్‌కు వెళ్ళండి|పంచుకోండి|లాగిన్|లాగౌట్|మునుపటి|తదుపరి|అనువదిస్తున్నాం…|కొన్ని కథనాలు ఆంగ్లంలో మాత్రమే ఉన్నాయి.|తాజా వార్తలు|మార్గదర్శకం|రకాలు',
  kn: 'ಕನ್ನಡ|ಎಲ್ಲಾ ಆಟಗಳು|ಮಾರ್ಗದರ್ಶಿಗಳು|ಸುದ್ದಿ|ಎಲ್ಲಾ ವರ್ಗಗಳು|ಎಲ್ಲಾ ಪ್ರದೇಶಗಳು|ಆಟಗಳು ಮತ್ತು ಸುದ್ದಿ ಹುಡುಕಿ|ಪೂರ್ಣ ಲೇಖನ ಓದಿ|ಮಾರ್ಗದರ್ಶಿಗಳು ಮತ್ತು ಕ್ರೀಡಾ ಸುದ್ದಿ|ಇನ್ನಷ್ಟು ನೋಡಿ|ಮುಖಪುಟಕ್ಕೆ ಹಿಂತಿರುಗಿ|ಹಂಚಿಕೊಳ್ಳಿ|ಲಾಗಿನ್|ಲಾಗ್‌ಔಟ್|ಹಿಂದಿನ|ಮುಂದಿನ|ಅನುವಾದಿಸಲಾಗುತ್ತಿದೆ…|ಕೆಲವು ಲೇಖನಗಳು ಇಂಗ್ಲಿಷ್‌ನಲ್ಲಿ ಮಾತ್ರ ಲಭ್ಯವಿವೆ.|ತಾಜಾ ಸುದ್ದಿ|ಮಾರ್ಗದರ್ಶಿ|ಪ್ರಕಾರಗಳು',
  ml: 'മലയാളം|എല്ലാ കളികളും|ഗൈഡുകൾ|വാർത്തകൾ|എല്ലാ വിഭാഗങ്ങളും|എല്ലാ പ്രദേശങ്ങളും|കളികളും വാർത്തകളും തിരയുക|ലേഖനം വായിക്കുക|ഗൈഡുകളും കായിക വാർത്തകളും|കൂടുതൽ കാണുക|ഹോമിലേക്ക് മടങ്ങുക|പങ്കിടുക|ലോഗിൻ|ലോഗൗട്ട്|മുൻപ്|അടുത്തത്|പരിഭാഷപ്പെടുത്തുന്നു…|ചില ലേഖനങ്ങൾ ഇംഗ്ലീഷിൽ മാത്രമേ ലഭ്യമാകൂ.|പുതിയ വാർത്തകൾ|ഗൈഡ്|വിഭാഗങ്ങൾ',
  pa: 'ਪੰਜਾਬੀ|ਸਾਰੀਆਂ ਖੇਡਾਂ|ਗਾਈਡਾਂ|ਖ਼ਬਰਾਂ|ਸਾਰੀਆਂ ਸ਼੍ਰੇਣੀਆਂ|ਸਾਰੇ ਖੇਤਰ|ਖੇਡਾਂ ਤੇ ਖ਼ਬਰਾਂ ਖੋਜੋ|ਪੂਰਾ ਲੇਖ ਪੜ੍ਹੋ|ਸਾਰੀਆਂ ਗਾਈਡਾਂ ਅਤੇ ਖੇਡ ਖ਼ਬਰਾਂ|ਹੋਰ ਵੇਖੋ|ਮੁੱਖ ਪੰਨੇ ਉੱਤੇ ਜਾਓ|ਸਾਂਝਾ ਕਰੋ|ਲੌਗ ਇਨ|ਲੌਗ ਆਊਟ|ਪਿਛਲਾ|ਅਗਲਾ|ਅਨੁਵਾਦ ਹੋ ਰਿਹਾ ਹੈ…|ਕੁਝ ਲੇਖ ਸਿਰਫ਼ ਅੰਗਰੇਜ਼ੀ ਵਿੱਚ ਹਨ।|ਤਾਜ਼ਾ ਖ਼ਬਰਾਂ|ਗਾਈਡ|ਕਿਸਮਾਂ',
  ur: 'اردو|تمام کھیل|رہنما|خبریں|تمام زمرے|تمام علاقے|کھیل اور خبریں تلاش کریں|مکمل مضمون پڑھیں|تمام رہنما اور کھیلوں کی خبریں|مزید دیکھیں|صفحہ اول پر جائیں|شیئر کریں|لاگ ان|لاگ آؤٹ|پچھلا|اگلا|ترجمہ جاری ہے…|کچھ مضامین صرف انگریزی میں دستیاب ہیں۔|تازہ خبریں|رہنما|اقسام',
  es: 'Español|Todos los juegos|Guías|Noticias|Todas las categorías|Todas las regiones|Buscar juegos y noticias|Leer artículo|Guías y noticias deportivas|Ver más|Volver al inicio|Compartir|Iniciar sesión|Cerrar sesión|Anterior|Siguiente|Traduciendo artículos…|Algunos artículos solo están disponibles en inglés.|Última hora|Guía|Géneros',
  fr: 'Français|Tous les jeux|Guides|Actualités|Toutes les catégories|Toutes les régions|Rechercher des jeux et des actualités|Lire la suite|Guides et actualités sportives|Voir plus|Retour à l’accueil|Partager|Connexion|Déconnexion|Précédent|Suivant|Traduction en cours…|Certains articles sont disponibles en anglais uniquement.|À la une|Guide|Genres',
  de: 'Deutsch|Alle Spiele|Leitfäden|Nachrichten|Alle Kategorien|Alle Regionen|Spiele und Nachrichten suchen|Artikel lesen|Leitfäden und Sportnachrichten|Mehr anzeigen|Zur Startseite|Teilen|Anmelden|Abmelden|Zurück|Weiter|Artikel werden übersetzt…|Einige Artikel sind nur auf Englisch verfügbar.|Eilmeldung|Leitfaden|Genres',
  ar: 'العربية|كل الألعاب|الأدلة|الأخبار|كل الفئات|كل المناطق|ابحث عن الألعاب والأخبار|اقرأ المقال كاملًا|الأدلة وأخبار الرياضة|عرض المزيد|العودة للرئيسية|مشاركة|تسجيل الدخول|تسجيل الخروج|السابق|التالي|جارٍ ترجمة المقالات…|بعض المقالات متاحة بالإنجليزية فقط.|أخبار عاجلة|دليل|الأنواع',
};

const sections = {
  en: 'Platforms & Esports|New Releases & Updates|Guides & Tips|Popular in India|Games Around the World|Explore Topics|Quick Links|Reach Us|Cookie Settings|Your email|Join the Discussion|Your name',
  hi: 'प्लैटफ़ॉर्म और ईस्पोर्ट्स|नई रिलीज़ और अपडेट|गाइड और सुझाव|भारत में लोकप्रिय|दुनिया भर के खेल|विषय देखें|त्वरित लिंक|संपर्क करें|कुकी सेटिंग्स|आपका ईमेल|चर्चा में शामिल हों|आपका नाम',
  gu: 'પ્લેટફોર્મ અને ઈસ્પોર્ટ્સ|નવી રિલીઝ અને અપડેટ્સ|માર્ગદર્શિકા અને સૂચનો|ભારતમાં લોકપ્રિય|વિશ્વભરની રમતો|વિષયો જુઓ|ઝડપી લિંક્સ|સંપર્ક કરો|કૂકી સેટિંગ્સ|તમારું ઇમેઇલ|ચર્ચામાં જોડાઓ|તમારું નામ',
  mr: 'प्लॅटफॉर्म आणि ईस्पोर्ट्स|नवीन प्रकाशने आणि अपडेट्स|मार्गदर्शिका आणि टिप्स|भारतात लोकप्रिय|जगभरातील खेळ|विषय पहा|द्रुत दुवे|संपर्क करा|कुकी सेटिंग्ज|तुमचा ईमेल|चर्चेत सहभागी व्हा|तुमचे नाव',
  bn: 'প্ল্যাটফর্ম ও ইস্পোর্টস|নতুন রিলিজ ও আপডেট|গাইড ও পরামর্শ|ভারতে জনপ্রিয়|বিশ্বজুড়ে খেলা|বিষয় দেখুন|দ্রুত লিঙ্ক|যোগাযোগ|কুকি সেটিংস|আপনার ইমেল|আলোচনায় যোগ দিন|আপনার নাম',
  ta: 'தளங்கள் மற்றும் மின்னணு விளையாட்டுகள்|புதிய வெளியீடுகள் மற்றும் புதுப்பிப்புகள்|வழிகாட்டிகள் மற்றும் குறிப்புகள்|இந்தியாவில் பிரபலமானவை|உலக விளையாட்டுகள்|தலைப்புகள்|விரைவு இணைப்புகள்|தொடர்பு|குக்கீ அமைப்புகள்|உங்கள் மின்னஞ்சல்|விவாதத்தில் சேரவும்|உங்கள் பெயர்',
  te: 'ప్లాట్‌ఫారమ్‌లు మరియు ఈస్పోర్ట్స్|కొత్త విడుదలలు, నవీకరణలు|మార్గదర్శకాలు, చిట్కాలు|భారతదేశంలో ప్రసిద్ధం|ప్రపంచ ఆటలు|అంశాలు|త్వరిత లింకులు|సంప్రదించండి|కుకీ సెట్టింగ్‌లు|మీ ఇమెయిల్|చర్చలో చేరండి|మీ పేరు',
  kn: 'ವೇದಿಕೆಗಳು ಮತ್ತು ಇಸ್ಪೋರ್ಟ್ಸ್|ಹೊಸ ಬಿಡುಗಡೆಗಳು ಮತ್ತು ನವೀಕರಣಗಳು|ಮಾರ್ಗದರ್ಶಿಗಳು ಮತ್ತು ಸಲಹೆಗಳು|ಭಾರತದಲ್ಲಿ ಜನಪ್ರಿಯ|ವಿಶ್ವದ ಆಟಗಳು|ವಿಷಯಗಳು|ತ್ವರಿತ ಲಿಂಕ್‌ಗಳು|ಸಂಪರ್ಕಿಸಿ|ಕುಕೀ ಸೆಟ್ಟಿಂಗ್‌ಗಳು|ನಿಮ್ಮ ಇಮೇಲ್|ಚರ್ಚೆಯಲ್ಲಿ ಭಾಗವಹಿಸಿ|ನಿಮ್ಮ ಹೆಸರು',
  ml: 'പ്ലാറ്റ്‌ഫോമുകളും ഇസ്‌പോർട്‌സും|പുതിയ റിലീസുകളും അപ്ഡേറ്റുകളും|ഗൈഡുകളും നുറുങ്ങുകളും|ഇന്ത്യയിൽ ജനപ്രിയം|ലോകമെമ്പാടുമുള്ള കളികൾ|വിഷയങ്ങൾ|ദ്രുത ലിങ്കുകൾ|ബന്ധപ്പെടുക|കുക്കി ക്രമീകരണങ്ങൾ|ഇമെയിൽ|ചർച്ചയിൽ ചേരുക|പേര്',
  pa: 'ਪਲੇਟਫਾਰਮ ਅਤੇ ਈਸਪੋਰਟਸ|ਨਵੀਆਂ ਰਿਲੀਜ਼ਾਂ ਤੇ ਅੱਪਡੇਟ|ਗਾਈਡਾਂ ਤੇ ਸੁਝਾਅ|ਭਾਰਤ ਵਿੱਚ ਪ੍ਰਸਿੱਧ|ਦੁਨੀਆ ਭਰ ਦੀਆਂ ਖੇਡਾਂ|ਵਿਸ਼ੇ ਵੇਖੋ|ਤੁਰੰਤ ਲਿੰਕ|ਸੰਪਰਕ ਕਰੋ|ਕੂਕੀ ਸੈਟਿੰਗਾਂ|ਤੁਹਾਡੀ ਈਮੇਲ|ਚਰਚਾ ਵਿੱਚ ਸ਼ਾਮਲ ਹੋਵੋ|ਤੁਹਾਡਾ ਨਾਮ',
  ur: 'پلیٹ فارم اور ای اسپورٹس|نئی ریلیز اور اپ ڈیٹس|رہنما اور تجاویز|بھارت میں مقبول|دنیا بھر کے کھیل|موضوعات|فوری روابط|رابطہ کریں|کوکی کی ترتیبات|آپ کا ای میل|گفتگو میں شامل ہوں|آپ کا نام',
  es: 'Plataformas y deportes electrónicos|Lanzamientos y novedades|Guías y consejos|Popular en India|Juegos del mundo|Explorar temas|Enlaces rápidos|Contacto|Configurar cookies|Tu correo|Únete al debate|Tu nombre',
  fr: 'Plateformes et esport|Sorties et mises à jour|Guides et conseils|Populaire en Inde|Jeux du monde|Explorer les thèmes|Liens rapides|Contact|Paramètres des cookies|Votre e-mail|Participer à la discussion|Votre nom',
  de: 'Plattformen und E-Sport|Neuheiten und Updates|Leitfäden und Tipps|Beliebt in Indien|Spiele weltweit|Themen entdecken|Schnellzugriff|Kontakt|Cookie-Einstellungen|Deine E-Mail|Mitdiskutieren|Dein Name',
  ar: 'المنصات والرياضات الإلكترونية|الإصدارات والتحديثات الجديدة|أدلة ونصائح|رائج في الهند|ألعاب حول العالم|استكشف المواضيع|روابط سريعة|تواصل معنا|إعدادات ملفات تعريف الارتباط|بريدك الإلكتروني|شارك في النقاش|اسمك',
};
const keys = 'name All PLAYBOOK NEWS categories regions search read catalog more home share login logout prev next waiting unavailable breaking guide genres platforms releases tips india world topics links contact cookies email discussion username'.split(' ');
const categories = {
  en: 'Game News|Releases|Updates|Guides & Tips|Esports|Indian Gaming|Game Profiles|Field & Team Ball Sports|Combat Sports & Martial Arts|Board, Tile & Strategy Games|Indigenous, Folk & Traditional Games|Racquet & Paddle Sports|Target & Precision Sports|Mind Sports & Tabletop Games|Winter & Ice Sports|Water & Aquatic Sports|Extreme & Adventure Sports|Esports & Competitive Digital Gaming|Athletic & Gymnastic Disciplines',
  hi: 'खेल समाचार|नई रिलीज़|अपडेट|गाइड और सुझाव|ईस्पोर्ट्स|भारतीय गेमिंग|खेल परिचय|टीम खेल|मार्शल आर्ट|रणनीति खेल|पारंपरिक खेल|रैकेट खेल|निशानेबाज़ी|दिमागी खेल|शीतकालीन खेल|जल खेल|साहसिक खेल|ईस्पोर्ट्स|एथलेटिक्स',
  gu: 'રમતના સમાચાર|નવી રિલીઝ|અપડેટ્સ|માર્ગદર્શિકા અને સૂચનો|ઈસ્પોર્ટ્સ|ભારતીય ગેમિંગ|રમત પરિચય|ટીમ રમતો|માર્શલ આર્ટ્સ|વ્યૂહરચનાની રમતો|પરંપરાગત રમતો|રેકેટ રમતો|નિશાનબાજી|બૌદ્ધિક રમતો|શિયાળુ રમતો|જળ રમતો|સાહસિક રમતો|ઈસ્પોર્ટ્સ|એથ્લેટિક્સ',
  mr: 'खेळांच्या बातम्या|नवीन प्रकाशने|अपडेट्स|मार्गदर्शिका व टिप्स|ईस्पोर्ट्स|भारतीय गेमिंग|खेळ परिचय|सांघिक खेळ|मार्शल आर्ट्स|रणनीतीचे खेळ|पारंपरिक खेळ|रॅकेट खेळ|नेमबाजी|बौद्धिक खेळ|हिवाळी खेळ|जल क्रीडा|साहसी खेळ|ईस्पोर्ट्स|मैदानी खेळ',
  bn: 'খেলার খবর|নতুন রিলিজ|আপডেট|গাইড ও পরামর্শ|ইস্পোর্টস|ভারতীয় গেমিং|খেলার পরিচয়|দলীয় খেলা|মার্শাল আর্ট|কৌশলের খেলা|ঐতিহ্যবাহী খেলা|র‍্যাকেট খেলা|লক্ষ্যভেদ|বুদ্ধির খেলা|শীতকালীন খেলা|জলক্রীড়া|দুঃসাহসিক খেলা|ইস্পোর্টস|অ্যাথলেটিক্স',
  ta: 'விளையாட்டுச் செய்திகள்|வெளியீடுகள்|புதுப்பிப்புகள்|வழிகாட்டிகள்|மின்னணு விளையாட்டுகள்|இந்திய விளையாட்டுகள்|விளையாட்டு அறிமுகம்|குழு விளையாட்டுகள்|தற்காப்புக் கலை|உத்தி விளையாட்டுகள்|பாரம்பரிய விளையாட்டுகள்|மட்டை விளையாட்டுகள்|இலக்கு விளையாட்டுகள்|அறிவு விளையாட்டுகள்|குளிர்கால விளையாட்டுகள்|நீர் விளையாட்டுகள்|சாகச விளையாட்டுகள்|மின்னணு விளையாட்டுகள்|தடகளம்',
  te: 'క్రీడా వార్తలు|విడుదలలు|నవీకరణలు|మార్గదర్శకాలు|ఈస్పోర్ట్స్|భారతీయ గేమింగ్|ఆటల పరిచయం|జట్టు ఆటలు|యుద్ధ కళలు|వ్యూహాత్మక ఆటలు|సాంప్రదాయ ఆటలు|రాకెట్ ఆటలు|లక్ష్య క్రీడలు|మేధో ఆటలు|శీతాకాల ఆటలు|జల క్రీడలు|సాహస క్రీడలు|ఈస్పోర్ట్స్|అథ్లెటిక్స్',
  kn: 'ಕ್ರೀಡಾ ಸುದ್ದಿ|ಬಿಡುಗಡೆಗಳು|ನವೀಕರಣಗಳು|ಮಾರ್ಗದರ್ಶಿಗಳು|ಇಸ್ಪೋರ್ಟ್ಸ್|ಭಾರತೀಯ ಗೇಮಿಂಗ್|ಆಟದ ಪರಿಚಯ|ತಂಡದ ಆಟಗಳು|ಸಮರ ಕಲೆಗಳು|ತಂತ್ರದ ಆಟಗಳು|ಸಾಂಪ್ರದಾಯಿಕ ಆಟಗಳು|ರಾಕೆಟ್ ಆಟಗಳು|ಗುರಿ ಆಟಗಳು|ಬುದ್ಧಿಯ ಆಟಗಳು|ಚಳಿಗಾಲದ ಆಟಗಳು|ಜಲ ಕ್ರೀಡೆಗಳು|ಸಾಹಸ ಕ್ರೀಡೆಗಳು|ಇಸ್ಪೋರ್ಟ್ಸ್|ಅಥ್ಲೆಟಿಕ್ಸ್',
  ml: 'കായിക വാർത്തകൾ|റിലീസുകൾ|അപ്ഡേറ്റുകൾ|ഗൈഡുകൾ|ഇസ്‌പോർട്‌സ്|ഇന്ത്യൻ ഗെയിമിംഗ്|കളികളുടെ പരിചയം|ടീം കളികൾ|ആയോധനകല|തന്ത്രപരമായ കളികൾ|പരമ്പരാഗത കളികൾ|റാക്കറ്റ് കളികൾ|ലക്ഷ്യ കായികം|ബുദ്ധി കളികൾ|ശീതകാല കളികൾ|ജല കായികം|സാഹസിക കളികൾ|ഇസ്‌പോർട്‌സ്|അത്‌ലറ്റിക്സ്',
  pa: 'ਖੇਡ ਖ਼ਬਰਾਂ|ਨਵੀਆਂ ਰਿਲੀਜ਼ਾਂ|ਅੱਪਡੇਟ|ਗਾਈਡਾਂ ਤੇ ਸੁਝਾਅ|ਈਸਪੋਰਟਸ|ਭਾਰਤੀ ਗੇਮਿੰਗ|ਖੇਡ ਜਾਣਕਾਰੀ|ਟੀਮ ਖੇਡਾਂ|ਮਾਰਸ਼ਲ ਆਰਟਸ|ਰਣਨੀਤੀ ਖੇਡਾਂ|ਰਵਾਇਤੀ ਖੇਡਾਂ|ਰੈਕੇਟ ਖੇਡਾਂ|ਨਿਸ਼ਾਨੇਬਾਜ਼ੀ|ਦਿਮਾਗੀ ਖੇਡਾਂ|ਸਰਦੀਆਂ ਦੀਆਂ ਖੇਡਾਂ|ਜਲ ਖੇਡਾਂ|ਸਾਹਸੀ ਖੇਡਾਂ|ਈਸਪੋਰਟਸ|ਐਥਲੈਟਿਕਸ',
  ur: 'کھیلوں کی خبریں|نئی ریلیز|اپ ڈیٹس|رہنما اور تجاویز|ای اسپورٹس|بھارتی گیمنگ|کھیلوں کا تعارف|ٹیم کھیل|مارشل آرٹس|حکمت عملی کے کھیل|روایتی کھیل|ریکیٹ کھیل|نشانہ بازی|ذہنی کھیل|سرمائی کھیل|آبی کھیل|مہم جوئی|ای اسپورٹس|ایتھلیٹکس',
  es: 'Noticias|Lanzamientos|Actualizaciones|Guías y consejos|Esports|Juegos en India|Perfiles de juegos|En equipo|Artes marciales|Estrategia|Tradicionales|Raqueta|Precisión|Juegos mentales|Invierno|Acuáticos|Aventura|Esports|Atletismo',
  fr: 'Actualités|Sorties|Mises à jour|Guides et conseils|Esport|Jeux en Inde|Fiches de jeux|Sports collectifs|Arts martiaux|Stratégie|Jeux traditionnels|Raquette|Précision|Jeux de réflexion|Hiver|Sports aquatiques|Aventure|Esport|Athlétisme',
  de: 'Spielenachrichten|Neuerscheinungen|Updates|Tipps und Leitfäden|E-Sport|Spiele in Indien|Spielprofile|Teamsport|Kampfsport|Strategiespiele|Traditionelle Spiele|Rückschlagspiele|Präzisionssport|Denksport|Wintersport|Wassersport|Abenteuer|E-Sport|Leichtathletik',
  ar: 'أخبار الألعاب|الإصدارات|التحديثات|أدلة ونصائح|الرياضات الإلكترونية|الألعاب الهندية|ملفات الألعاب|ألعاب جماعية|فنون قتالية|ألعاب استراتيجية|ألعاب تقليدية|رياضات المضرب|رياضات الدقة|ألعاب ذهنية|رياضات شتوية|رياضات مائية|رياضات المغامرة|الرياضات الإلكترونية|ألعاب القوى',
};

const quotaMessages = {
  en: 'Translation limit reached. Showing the English article.',
  hi: 'अनुवाद की सीमा पूरी हो गई है। लेख अंग्रेज़ी में दिखाया जा रहा है।',
  gu: 'અનુવાદની મર્યાદા પૂરી થઈ ગઈ છે. લેખ અંગ્રેજીમાં બતાવવામાં આવી રહ્યો છે.',
  mr: 'भाषांतराची मर्यादा संपली आहे. लेख इंग्रजीत दाखवला जात आहे.',
  bn: 'অনুবাদের সীমা শেষ হয়েছে। লেখাটি ইংরেজিতে দেখানো হচ্ছে।',
  ta: 'மொழிபெயர்ப்பு வரம்பு முடிந்தது. கட்டுரை ஆங்கிலத்தில் காட்டப்படுகிறது.',
  te: 'అనువాద పరిమితి ముగిసింది. కథనం ఆంగ్లంలో చూపబడుతోంది.',
  kn: 'ಅನುವಾದದ ಮಿತಿ ಮುಗಿದಿದೆ. ಲೇಖನವನ್ನು ಇಂಗ್ಲಿಷ್‌ನಲ್ಲಿ ತೋರಿಸಲಾಗುತ್ತಿದೆ.',
  ml: 'പരിഭാഷയുടെ പരിധി തീർന്നു. ലേഖനം ഇംഗ്ലീഷിൽ കാണിക്കുന്നു.',
  pa: 'ਅਨੁਵਾਦ ਦੀ ਸੀਮਾ ਖ਼ਤਮ ਹੋ ਗਈ ਹੈ। ਲੇਖ ਅੰਗਰੇਜ਼ੀ ਵਿੱਚ ਦਿਖਾਇਆ ਜਾ ਰਿਹਾ ਹੈ।',
  ur: 'ترجمے کی حد پوری ہو گئی ہے۔ مضمون انگریزی میں دکھایا جا رہا ہے۔',
  es: 'Se alcanzó el límite de traducción. El artículo se muestra en inglés.',
  fr: 'Limite de traduction atteinte. L’article est affiché en anglais.',
  de: 'Übersetzungslimit erreicht. Der Artikel wird auf Englisch angezeigt.',
  ar: 'تم بلوغ حد الترجمة. يُعرض المقال باللغة الإنجليزية.',
};
export const languages = Object.fromEntries(Object.entries(rows).map(([code, row]) => {
  const values = (row + '|' + sections[code]).split('|');
  const names = categories[code].split('|');
  const labels = Object.fromEntries(keys.map((key, i) => [key, values[i]]));
  labels.quota = quotaMessages[code];
  labels.unsupported = code === 'te'
    ? 'Lecto తెలుగు అనువాదానికి మద్దతు ఇవ్వడం లేదు. వ్యాసం ఆంగ్లంలో చూపబడుతుంది.'
    : 'Lecto does not support this language. Showing the English article.';
  labels.category = (name, fallback) => code === 'en' ? fallback : names[categories.en.split('|').indexOf(name)] || fallback;
  return [code, labels];
}));
export const LanguageContext = createContext('en');
export const useLabels = () => languages[useContext(LanguageContext)];
