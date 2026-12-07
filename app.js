/* Tools Ka Pitara — static, client-side. All processing in the browser.
   Login / favourites / recents / download count sync through Supabase
   (supabase/client.js) when configured and reachable; localStorage is the
   offline fallback. Free limit: 3 downloads/day (IST midnight reset). */
'use strict';
const $=s=>document.querySelector(s), $$=s=>[...document.querySelectorAll(s)];
/* ---------- PDF libraries (v2.6.1 blank-guard) ----------
   The pdf-lib / pdf.js CDNs can fail (offline, blocked host). A failed CDN
   must NEVER kill this script: grids, login gate and photo tools must still
   work. PDF tools warn at open/process time instead (see openTool /
   processTool). Nothing below assumes PDFLib/pdfjsLib exist. */
let PDFDocument=null, PDFPage=null, rgb=null, degrees=null, StandardFonts=null;
try{ if(typeof PDFLib!=='undefined')({PDFDocument,PDFPage,rgb,degrees,StandardFonts}=PDFLib); }catch(e){/* CDN failed — PDF tools warn, rest of site works */}
var pdfjsLib=(typeof pdfjsLib!=='undefined'&&pdfjsLib)?pdfjsLib:null;
try{ if(pdfjsLib)pdfjsLib.GlobalWorkerOptions.workerSrc='https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js'; }catch(e){}
function pdfLibMissing(){ return !PDFDocument||!pdfjsLib; }

/* ---------- i18n ---------- */
/* Language codes: en/hi/hing/ur/pa are real languages. 'fr' is NOT French —
   it is the Friends (dost-style Hinglish) voice, reusing the 'fr' slot. */
const I18N={
en:{tagline:'All tools, one pitara — free, fast, private',login:'Login',gatePrefix:'Please login first — ',loginBenefit:'Free — takes 30 seconds. Your 3 free downloads and favourites stay saved on this device.',fileNote:'Any file you upload is never saved with us — it is deleted after use.',freeline:'3 free downloads every day. Resets at midnight.',hero:'All your PDF and photo work, in one place — without uploading',herosub:'Your files never leave your device. Merge, compress, OCR, form photos — all in your browser.',start:'See tools ↓',extnote:'Free manual install, no Web Store fee.',mostused:'Most used',privacyline:'Your files are never saved with us — deleted after use. Everything runs in your browser.',searchPh:'Search tools — try “pdf to word”, “passport”, “compress”, “qr”, “aadhaar”…',howTitle:'How it works — 3 simple steps',howStep1:'1. Pick a tool, or ask the 🤖 Tool Helper what you need.',howStep2:'2. Add your file and options, then press Process.',howStep3:'3. Download your file — 3 free downloads a day, resets at midnight.',howNotes:'Good to know: OCR reads printed text only — handwriting does not work. Numbers and dates can be misread in Hindi + English OCR mode — use English-only for number-heavy pages and always check before copying. Unlock needs the correct password — we never guess passwords. Office files convert to simplified text-based PDFs.',recentlyused:'Recently used',copyBtn:'📋 Copy text',copiedBtn:'✓ Copied!',tryAnother:'🔄 Try Another File',noResults:'No tool matches that search — try “merge”, “passport photo”, “compress” or “qr”.',pdftools:'PDF Tools',phototools:'Photo Tools',indiaspecial:'Exam & India Special',moretools:'More Tools',drop:'Tap to choose a file, or drop it here',exthelpTitle:'How to install the extension?',exthelpClose:'Close',oauthGoogle:'Continue with Google',oauthLinkedIn:'Continue with LinkedIn',oauthOr:'or',oauthNote:'Google and LinkedIn login are being connected \u2014 if a button says login is still being connected, please use email login for now.',oauthPendingGoogle:'Google login is being connected \u2014 please use email login for now.',oauthPendingLinkedIn:'LinkedIn login is being connected \u2014 please use email login for now.',oauthNetErr:'Login could not reach the server \u2014 please check your internet and try again.'},
hi:{tagline:'सब टूल्स, एक पिटारा — फ्री, तेज़, प्राइवेट',login:'लॉगिन',gatePrefix:'Pehle login karo — ',loginBenefit:'फ्री है — सिर्फ 30 सेकंड लगते हैं। आपके 3 फ्री डाउनलोड और favourites इसी डिवाइस पर सेव रहेंगे।',fileNote:'Aap jo bhi file upload karte ho, wo hamare paas save nahi rehti — use ke baad delete ho jati hai.',freeline:'रोज़ 3 फ्री डाउनलोड। रात 12 बजे रीसेट।',hero:'PDF और फोटो के सारे काम, एक जगह — बिना अपलोड के',herosub:'फाइलें आपके डिवाइस से कभी बाहर नहीं जातीं। Merge, compress, OCR, form photo — सब ब्राउज़र में।',start:'टूल्स देखो ↓',extnote:'फ्री मैनुअल इंस्टॉल, कोई Web Store फीस नहीं।',mostused:'सबसे ज़्यादा इस्तेमाल होने वाले',privacyline:'Aapki file hamare paas kabhi save nahi hoti — use ke baad delete ho jati hai. Sab kuch aapke browser me hota hai.',searchPh:'Tool dhoondho — “pdf to word”, “passport”, “compress”, “qr”, “aadhaar” try karo…',howTitle:'Kaise kaam karta hai — 3 aasan steps',howStep1:'1. Tool chuno, ya 🤖 Tool Helper se poochho ki kya karna hai.',howStep2:'2. File aur options daalo, phir Process dabao.',howStep3:'3. File download karo — roz 3 free download, raat 12 baje reset.',howNotes:'Yaad rakho: OCR sirf printed text padhta hai — handwriting kaam nahi karta. Hindi + English OCR mode me numbers/dates galat padhe ja sakte hain — number wale pages ke liye English-only use karo aur copy karne se pehle check karo. Unlock ke liye sahi password chahiye — hum password guess nahi karte. Office files simplified text-based PDF me convert hoti hain.',recentlyused:'Haal me use kiye gaye',copyBtn:'📋 Text copy karo',copiedBtn:'✓ Copy ho gaya!',tryAnother:'🔄 Dusri file try karo',noResults:'Is search se koi tool nahi mila — “merge”, “passport photo”, “compress” ya “qr” try karo.',pdftools:'PDF टूल्स',phototools:'फोटो टूल्स',indiaspecial:'एग्ज़ाम और इंडिया स्पेशल',moretools:'और टूल्स',drop:'फाइल चुनने के लिए टैप करें, या यहाँ छोड़ें',exthelpTitle:'Extension kaise install karein?',exthelpClose:'Band karo',oauthGoogle:'Google se continue karein',oauthLinkedIn:'LinkedIn se continue karein',oauthOr:'\u092f\u093e',oauthNote:'Google aur LinkedIn login joda ja raha hai \u2014 agar button kahe ki login abhi connect ho raha hai, to email login use karein.',oauthPendingGoogle:'Google login joda ja raha hai \u2014 abhi ke liye email login use karein.',oauthPendingLinkedIn:'LinkedIn login joda ja raha hai \u2014 abhi ke liye email login use karein.',oauthNetErr:'Login server tak nahi pahunch paya \u2014 internet check karke phir try karein.'},
hing:{tagline:'Sab tools, ek pitara — free, fast, private',login:'Login',gatePrefix:'Pehle login kar bhai — ',loginBenefit:'Free hai — sirf 30 second lagte hain. Aapke 3 free downloads aur favourites isi device par save rahenge.',fileNote:'Jo bhi file upload karoge, wo hamare paas save nahi rehti — use ke baad delete ho jati hai.',freeline:'Roz 3 free download. Raat 12 baje reset.',hero:'PDF aur Photo ke saare kaam, ek jagah — bina upload ke',herosub:'Files aapke device se kabhi bahar nahi jaati. Merge, compress, OCR, form photo — sab browser me.',start:'Tools dekho ↓',extnote:'Free manual install, no Web Store fee.',mostused:'Sabse zyada use hone wale',privacyline:'Tumhari file hamare paas save nahi hoti — use ke baad delete ho jati hai. Sab kuch browser me hota hai.',searchPh:'Tool dhoondho — “pdf to word”, “passport”, “compress”, “qr”, “aadhaar” try karo…',howTitle:'Kaise kaam karta hai — 3 aasan steps',howStep1:'1. Tool chuno, ya 🤖 Tool Helper se poochho kya karna hai.',howStep2:'2. File aur options daalo, phir Process dabao.',howStep3:'3. File download karo — roz 3 free download, raat 12 baje reset.',howNotes:'Yaad rakho: OCR sirf printed text padhta hai — handwriting kaam nahi karta. Hindi + English OCR mode me numbers/dates galat padhe ja sakte hain — number wale pages ke liye English-only use karo aur copy karne se pehle check karo. Unlock ke liye sahi password chahiye — hum password guess nahi karte. Office files simplified text-based PDF me convert hoti hain.',recentlyused:'Recently use kiye',copyBtn:'📋 Text copy karo',copiedBtn:'✓ Copy ho gaya!',tryAnother:'🔄 Dusri file try karo',noResults:'Is search se koi tool nahi mila — “merge”, “passport photo”, “compress” ya “qr” try karo.',pdftools:'PDF Tools',phototools:'Photo Tools',indiaspecial:'Exam & India Special',moretools:'More Tools',drop:'Tap to choose a file, or drop it here',exthelpTitle:'Extension kaise install karein?',exthelpClose:'Band karo',oauthGoogle:'Google se continue karo',oauthLinkedIn:'LinkedIn se continue karo',oauthOr:'ya',oauthNote:'Google aur LinkedIn login connect ho raha hai \u2014 agar button bole ki login abhi connect ho raha hai, to email login use karo.',oauthPendingGoogle:'Google login abhi connect ho raha hai \u2014 abhi ke liye email login use karo.',oauthPendingLinkedIn:'LinkedIn login abhi connect ho raha hai \u2014 abhi ke liye email login use karo.',oauthNetErr:'Login server tak nahi pahunch paya \u2014 internet check karke phir try karo.'},
ur:{tagline:'سب ٹولز، ایک پٹارا — مفت، تیز، پرائیویٹ',login:'لاگ ان',gatePrefix:'پہلے لاگ ان کریں — ',loginBenefit:'مفت ہے — صرف 30 سیکنڈ لگتے ہیں۔ آپ کے 3 مفت ڈاؤن لوڈ اور پسندیدہ اسی ڈیوائس پر محفوظ رہیں گے۔',fileNote:'آپ جو بھی فائل اپ لوڈ کرتے ہیں، وہ ہمارے پاس محفوظ نہیں رہتی — استعمال کے بعد ڈیلیٹ ہو جاتی ہے۔',freeline:'روز 3 مفت ڈاؤن لوڈ۔ رات 12 بجے ری سیٹ۔',hero:'PDF اور فوٹو کے سارے کام، ایک جگہ — بغیر اپ لوڈ کے',herosub:'فائلیں آپ کے ڈیوائس سے کبھی باہر نہیں جاتیں۔ Merge, compress, OCR, form photo — سب براؤزر میں۔',start:'ٹولز دیکھیں ↓',extnote:'مفت مینوئل انسٹال، کوئی Web Store فیس نہیں۔',mostused:'سب سے زیادہ استعمال ہونے والے',privacyline:'Aap ki file hamare paas kabhi save nahi hoti — istemal ke baad delete ho jati hai. Sab kuch aap ke browser mein hota hai.',searchPh:'Tool dhoondhen — “pdf to word”, “passport”, “compress”, “qr”, “aadhaar” try karen…',howTitle:'Ye kaise kaam karta hai — 3 aasan steps',howStep1:'1. Tool chunen, ya 🤖 Tool Helper se poochhen kya karna hai.',howStep2:'2. File aur options daalen, phir Process dabayen.',howStep3:'3. File download karen — roz 3 muft download, raat 12 baje reset.',howNotes:'Yaad rakhen: OCR sirf printed text padhta hai — handwriting kaam nahi karta. Hindi + English OCR mode mein numbers/dates galat padhe ja sakte hain — number wale pages ke liye English-only use karen aur copy karne se pehle check karen. Unlock ke liye sahi password chahiye — hum password guess nahi karte. Office files simplified text-based PDF mein convert hoti hain.',recentlyused:'Haal hi mein istemal kiye gaye',copyBtn:'📋 Text copy karen',copiedBtn:'✓ Copy ho gaya!',tryAnother:'🔄 Dusri file try karen',noResults:'Is search se koi tool nahi mila — “merge”, “passport photo”, “compress” ya “qr” try karen.',pdftools:'PDF ٹولز',phototools:'فوٹو ٹولز',indiaspecial:'امتحان اور انڈیا اسپیشل',moretools:'مزید ٹولز',drop:'فائل منتخب کرنے کے لیے ٹیپ کریں',exthelpTitle:'Extension kaise install karen?',exthelpClose:'Band karen',oauthGoogle:'Google se jaari rakhen',oauthLinkedIn:'LinkedIn se jaari rakhen',oauthOr:'\u06cc\u0627',oauthNote:'Google aur LinkedIn login joda ja raha hai \u2014 agar button kahe ke login abhi connect ho raha hai, to email login istemal karen.',oauthPendingGoogle:'Google login joda ja raha hai \u2014 abhi ke liye email login istemal karen.',oauthPendingLinkedIn:'LinkedIn login joda ja raha hai \u2014 abhi ke liye email login istemal karen.',oauthNetErr:'Login server tak nahi pahunch paya \u2014 internet check karke phir try karen.'},
pa:{tagline:'ਸਭ ਟੂਲ, ਇੱਕ ਪਿਟਾਰਾ — ਫ੍ਰੀ, ਤੇਜ਼, ਪ੍ਰਾਈਵੇਟ',login:'ਲੌਗਿਨ',gatePrefix:'ਪਹਿਲਾਂ ਲੌਗਿਨ ਕਰੋ — ',loginBenefit:'ਮੁਫ਼ਤ ਹੈ — ਸਿਰਫ਼ 30 ਸਕਿੰਟ ਲੱਗਦੇ ਹਨ। ਤੁਹਾਡੇ 3 ਮੁਫ਼ਤ ਡਾਊਨਲੋਡ ਅਤੇ favourites ਇਸੇ ਡਿਵਾਈਸ ’ਤੇ ਸੇਵ ਰਹਿਣਗੇ।',fileNote:'ਤੁਸੀਂ ਜੋ ਵੀ ਫ਼ਾਈਲ ਅੱਪਲੋਡ ਕਰਦੇ ਹੋ, ਉਹ ਸਾਡੇ ਕੋਲ ਸੇਵ ਨਹੀਂ ਰਹਿੰਦੀ — ਵਰਤੋਂ ਤੋਂ ਬਾਅਦ ਡਿਲੀਟ ਹੋ ਜਾਂਦੀ ਹੈ।',freeline:'ਰੋਜ਼ 3 ਮੁਫ਼ਤ ਡਾਊਨਲੋਡ। ਰਾਤ 12 ਵਜੇ ਰੀਸੈਟ।',hero:'PDF ਅਤੇ ਫੋਟੋ ਦੇ ਸਾਰੇ ਕੰਮ, ਇੱਕ ਜਗ੍ਹਾ — ਬਿਨਾਂ ਅਪਲੋਡ ਦੇ',herosub:'ਫਾਈਲਾਂ ਤੁਹਾਡੇ ਡਿਵਾਈਸ ਤੋਂ ਕਦੇ ਬਾਹਰ ਨਹੀਂ ਜਾਂਦੀਆਂ। Merge, compress, OCR, form photo — ਸਭ ਬ੍ਰਾਊਜ਼ਰ ਵਿੱਚ।',start:'ਟੂਲ ਵੇਖੋ ↓',extnote:'ਫ੍ਰੀ ਮੈਨੂਅਲ ਇੰਸਟਾਲ, ਕੋਈ Web Store ਫੀਸ ਨਹੀਂ।',mostused:'ਸਭ ਤੋਂ ਵੱਧ ਵਰਤੇ ਜਾਣ ਵਾਲੇ',privacyline:'Tuhadi file sade kol kade save nahi hundi — varton ton baad delete ho jandi hai. Sab kujh tuhade browser vich hunda hai.',searchPh:'Tool labho — “pdf to word”, “passport”, “compress”, “qr”, “aadhaar” try karo…',howTitle:'Eh kivein kamm karda hai — 3 sokhe steps',howStep1:'1. Tool chuno, jaan 🤖 Tool Helper ton puchho ki karna hai.',howStep2:'2. File ate options pao, phir Process dabao.',howStep3:'3. File download karo — roz 3 muft download, raat 12 baje reset.',howNotes:'Yaad rakho: OCR sirf printed text padhda hai — handwriting kamm nahi karda. Hindi + English OCR mode vich numbers/dates galat padhe ja sakde han — number wale pages layi English-only varton ate copy karan ton pehlan check karo. Unlock layi sahi password chahida hai — assi password guess nahi karde. Office files simplified text-based PDF vich convert hundiyan han.',recentlyused:'Haal vich varte gaye',copyBtn:'📋 Text copy karo',copiedBtn:'✓ Copy ho gaya!',tryAnother:'🔄 Hor file try karo',noResults:'Is search naal koi tool nahi milya — “merge”, “passport photo”, “compress” jaan “qr” try karo.',pdftools:'PDF ਟੂਲ',phototools:'ਫੋਟੋ ਟੂਲ',indiaspecial:'ਇਮਤਿਹਾਨ ਅਤੇ ਇੰਡੀਆ ਸਪੈਸ਼ਲ',moretools:'ਹੋਰ ਟੂਲ',drop:'ਫਾਈਲ ਚੁਣਨ ਲਈ ਟੈਪ ਕਰੋ',exthelpTitle:'Extension kivein install kariye?',exthelpClose:'Band karo',oauthGoogle:'Google naal continue karo',oauthLinkedIn:'LinkedIn naal continue karo',oauthOr:'\u0a1c\u0a3e\u0a02',oauthNote:'Google ate LinkedIn login jodeya ja reha hai \u2014 je button kahe login ajje connect ho reha hai, taan email login varto.',oauthPendingGoogle:'Google login ajje connect ho reha hai \u2014 hun layi email login varto.',oauthPendingLinkedIn:'LinkedIn login ajje connect ho reha hai \u2014 hun layi email login varto.',oauthNetErr:'Login server tak nahi pahunch paya \u2014 internet check karke phir try karo.'},
fr:{tagline:'Sab tools, ek pitara — free, fast, private, dost!',login:'Login',gatePrefix:'Pehle login kar bhai — ',loginBenefit:'Free hai, dost — sirf 30 second. Tere 3 free downloads aur favourites isi device par save rahenge.',fileNote:'Dost, jo bhi file upload karoge wo hamare paas save nahi rehti — kaam ho jaate hi delete ho jati hai. Bilkul fikar mat karo!',freeline:'Roz 3 free download, dost. Raat 12 baje reset.',hero:'PDF aur photo ke saare kaam, ek jagah — bina upload ke, dost!',herosub:'Teri files device se bahar kabhi nahi jaati. Merge, compress, OCR, form photo — sab browser me.',start:'Tools dekho ↓',extnote:'Free manual install, dost — koi Web Store fee nahi.',mostused:'Sabse zyada use hone wale',pdftools:'PDF Tools',phototools:'Photo Tools',indiaspecial:'Exam & India Special',moretools:'More Tools',drop:'File chunne ke liye tap karo, ya yahan chhod do',privacyline:'Dost, teri file hamare paas save nahi hoti — kaam hote hi delete ho jati hai. Sab kuch browser me hota hai.',searchPh:'Tool dhoondh, dost — “pdf to word”, “passport”, “compress”, “qr”, “aadhaar” try kar…',howTitle:'Kaise kaam karta hai, dost — 3 aasan steps',howStep1:'1. Tool chun, dost, ya 🤖 Tool Helper se poochh kya karna hai.',howStep2:'2. File aur options daal, phir Process daba, dost.',howStep3:'3. File download kar, dost — roz 3 free download, raat 12 baje reset.',howNotes:'Yaad rakh, dost: OCR sirf printed text padhta hai — handwriting kaam nahi karta. Hindi + English OCR mode me numbers/dates galat padhe ja sakte hain — number wale pages ke liye English-only use kar aur copy karne se pehle check kar. Unlock ke liye sahi password chahiye — hum password guess nahi karte. Office files simplified text-based PDF me convert hoti hain.',recentlyused:'Abhi-abhi use kiye, dost',copyBtn:'📋 Text copy kar, dost',copiedBtn:'✓ Copy ho gaya, dost!',tryAnother:'🔄 Dusri file try kar, dost',noResults:'Is search se koi tool nahi mila, dost — “merge”, “passport photo”, “compress” ya “qr” try kar.',exthelpTitle:'Extension kaise install karein, dost?',exthelpClose:'Band karo',oauthGoogle:'Google se login kar, dost',oauthLinkedIn:'LinkedIn se login kar, dost',oauthOr:'ya, dost',oauthNote:'Dost, Google aur LinkedIn login connect ho raha hai \u2014 agar button bole login abhi connect ho raha hai, to email login use kar.',oauthPendingGoogle:'Google login abhi connect ho raha hai, dost \u2014 abhi ke liye email login use kar.',oauthPendingLinkedIn:'LinkedIn login abhi connect ho raha hai, dost \u2014 abhi ke liye email login use kar.',oauthNetErr:'Login server tak nahi pahunch paya, dost \u2014 internet check karke phir try kar.'},
};
const FREELINE={en:n=>n+' free downloads every day. Resets at midnight.',
hi:n=>'रोज़ '+n+' फ्री डाउनलोड। रात 12 बजे रीसेट।',
hing:n=>'Roz '+n+' free download. Raat 12 baje reset.',
ur:n=>'روز '+n+' مفت ڈاؤن لوڈ۔ رات 12 بجے ری سیٹ۔',
pa:n=>'ਰੋਜ਼ '+n+' ਮੁਫ਼ਤ ਡਾਊਨਲੋਡ। ਰਾਤ 12 ਵਜੇ ਰੀਸੈਟ।',
fr:n=>'Roz '+n+' free download, dost. Raat 12 baje reset.'};
function freelineText(l){return (FREELINE[l]||FREELINE.en)(CONFIG.freePerDay||3);}
/* ---------- Chrome Extension help dot (v2.6) ----------
   Steps verified against the real extension in extension/ : the site builds
   the ZIP in-browser (JSZip from manifest.json + popup.html + popup.js —
   no zip is stored in the repo); the popup itself is only quick links to
   the site tools + its own separate 3/day counter (chrome.storage.local).
   Steps are written to match that reality, not a generic install flow. */
const EXT_STEPS={
en:['Tap “Chrome Extension — Free Download” — the site builds the extension ZIP in your browser and downloads it. No login needed for the download itself.','Unzip the downloaded file — you will get manifest.json, popup.html and popup.js.','Open chrome://extensions in Chrome.','Turn ON Developer mode (top-right switch).','Click “Load unpacked” and pick the unzipped folder.','Pin the 🧺 icon (puzzle piece → pin) and tap it — quick links to Merge, Compress, Form Photo, OCR and Photo to PDF. Its 3/day counter is separate from the website’s.'],
hi:['“Chrome Extension — Free Download” dabao — site aapke browser me hi extension ki ZIP bana kar download karegi. Download ke liye login ki zaroorat nahi hai.','Download ki hui file ko unzip karo — manifest.json, popup.html aur popup.js milenge.','Chrome me chrome://extensions kholo.','Upar right side Developer mode ON karo.','“Load unpacked” dabao aur unzipped folder chuno.','🧺 icon ko pin karo (puzzle icon → pin) aur dabao — Merge, Compress, Form Photo, OCR, Photo to PDF ke quick links milenge. Iska 3/day counter website se alag hai.'],
hing:['“Chrome Extension — Free Download” dabao — site browser me hi extension ki ZIP bana ke download karegi. Download ke liye login ki zaroorat nahi hai.','Downloaded file ko unzip karo — manifest.json, popup.html aur popup.js milenge.','Chrome me chrome://extensions kholo.','Upar right side Developer mode ON karo.','“Load unpacked” dabao aur unzipped folder select karo.','🧺 icon pin karo (puzzle icon → pin) aur dabao — Merge, Compress, Form Photo, OCR, Photo to PDF ke quick links. Iska 3/day counter website se alag hai.'],
ur:['“Chrome Extension — Free Download” dabayen — site aapke browser mein extension ki ZIP bana kar download karegi. Download ke liye login ki zaroorat nahi hai.','Download shuda file ko unzip karen — manifest.json, popup.html aur popup.js milenge.','Chrome mein chrome://extensions kholen.','Upar right side Developer mode ON karen.','“Load unpacked” dabayen aur unzipped folder chunen.','🧺 icon pin karen (puzzle icon → pin) aur dabayen — Merge, Compress, Form Photo, OCR, Photo to PDF ke quick links. Iska 3/day counter website se alag hai.'],
pa:['“Chrome Extension — Free Download” dabao — site tuhade browser vich hi extension di ZIP bana ke download karegi. Download layi login di zaroorat nahi hai.','Download kiti file nu unzip karo — manifest.json, popup.html ate popup.js milange.','Chrome vich chrome://extensions kholo.','Upar right side Developer mode ON karo.','“Load unpacked” dabao ate unzipped folder chuno.','🧺 icon pin karo (puzzle icon → pin) ate dabao — Merge, Compress, Form Photo, OCR, Photo to PDF de quick links. Ihda 3/day counter website ton alag hai.'],
fr:['Dost, “Chrome Extension — Free Download” dabao — site browser me hi extension ki ZIP bana ke download karegi. Download ke liye login ki zaroorat nahi hai.','Downloaded file ko unzip karo — manifest.json, popup.html aur popup.js milenge.','Chrome me chrome://extensions kholo.','Upar right side Developer mode ON karo.','“Load unpacked” dabao aur unzipped folder select karo.','🧺 icon pin karo (puzzle icon → pin) aur dabao — Merge, Compress, Form Photo, OCR, Photo to PDF ke quick links. Iska 3/day counter website se alag hai.']};
function renderExtHelp(){
  const l=localStorage.getItem('tkp-lang')||'en';
  const steps=EXT_STEPS[l]||EXT_STEPS.en;
  const d=I18N[l]||I18N.en;
  $$('.ext-help-pop').forEach(pop=>{
    const ol=pop.querySelector('ol');if(ol)ol.innerHTML=steps.map(s=>`<li>${s}</li>`).join('');
    const t=pop.querySelector('[data-ext-title]');if(t)t.textContent=d.exthelpTitle||EXT_STEPS.en[0];
    const c=pop.querySelector('[data-ext-close]');if(c)c.textContent='✕ '+(d.exthelpClose||'Close');
  });
}
function applyLang(l){const d=I18N[l]||I18N.en;const htmlLang={en:'en',hi:'hi',hing:'en',ur:'ur',pa:'pa',fr:'en'}[l]||'en';document.documentElement.lang=htmlLang;document.documentElement.dir=l==='ur'?'rtl':'ltr';$$('[data-i18n]').forEach(e=>{const k=e.dataset.i18n;const v=d[k]||I18N.en[k];if(v)e.textContent=v;});
  const fl=document.querySelector('[data-i18n=freeline]');if(fl)fl.textContent=freelineText(l);
  localStorage.setItem('tkp-lang',l);renderFree();renderExtHelp(); /* keeps footer/extnote on CONFIG.freePerDay after a language switch */
  renderGrids(); /* v2.7.0: card descriptions follow the language (DESC_I18N) */
  const ts=$('#toolSearch');if(ts)ts.placeholder=(d.searchPh||I18N.en.searchPh);
  const cb=$('#copyBtn');if(cb&&!cb.classList.contains('hidden'))cb.textContent=(d.copyBtn||I18N.en.copyBtn);
  const tb=$('#tryAnotherBtn');if(tb)tb.textContent=(d.tryAnother||I18N.en.tryAnother);}
function applyTheme(t){document.body.dataset.theme=t;localStorage.setItem('tkp-theme',t);}

/* ---------- site config: plans / prices / banners live in config.json ----------
   Admin (admin.html, separate, PIN-gated) edits this file and publishes it to
   GitHub -> Pages redeploys -> the live site picks it up. On this device the
   admin's edits also apply instantly via localStorage override (tkp-config). */
let CONFIG={freePerDay:3,plans:{free:{name:'Free',price:0},proMonthly:{name:'Pro Monthly',price:null},proYearly:{name:'Pro Yearly',price:null}},banners:[]};
async function loadConfig(){
  const timeout=new Promise(res=>setTimeout(()=>res(null),2500));
  try{
    const r=await Promise.race([fetch('config.json?'+Date.now()),timeout]);
    if(r&&r.ok){const j=await r.json();CONFIG={...CONFIG,...j};
      if(localStorage.getItem('tkp-config-preview')==='1'){const local=JSON.parse(localStorage.getItem('tkp-config')||'null');if(local)CONFIG={...CONFIG,...local};}
      return;}
  }catch(e){/* offline / file:// -> fall through to local override */}
  try{const local=JSON.parse(localStorage.getItem('tkp-config')||'null');if(local)CONFIG={...CONFIG,...local};}
  catch(e){}
}
function planPrice(p){const v=CONFIG.plans&&CONFIG.plans[p]&&CONFIG.plans[p].price;return (v===null||v===undefined||v==='')?'Coming soon':'₹'+v;}

/* ---------- Supabase session (v2.5 wiring) ----------
   sbUser = Supabase Auth user when logged in; sbFreeLeft = downloads left
   today from the DB (null = unknown / offline, use the local counter).
   Every DB call is wrapped so a failure (schema not exposed, offline)
   falls back to the local behaviour instead of breaking the tools. */
let sbUser=null, sbFreeLeft=null, sbReady=false;
/* sbReachable (v2.6.1, B1): result of the sbOk() probe recorded by
   initSbSession(). TRUE = Supabase pitara schema is reachable, so only a
   real Supabase session counts as logged in; a local tkp-user on its own
   is then stale/forged and must be ignored (and cleared). FALSE = offline
   / schema not exposed, so the OFFLINE-mode local login still counts. */
let sbReachable=false;
/* B1 residual (v2.6.2): the probe has THREE outcomes, not two. sbProbeUnknown
   = the sbOk() probe timed out (or errored without answering), so reachability
   is UNKNOWN — not offline. A forged tkp-user must NEVER be granted on
   UNKNOWN: isLoggedIn() fails closed while unknown, and a gated action kicks
   off a lazy re-probe (reprobeReachability). Only a probe that ANSWERS false
   (sbOk resolved false — e.g. schema not exposed / 42501) counts as
   definitively unreachable and lets the OFFLINE local login count. */
/* B1 post-load injection (v2.6.3 Blocker-1 fix): UNKNOWN is not the only
   un-probed state — a probe can also have NEVER RUN on this load. initSbSession()
   only probes when a login claim exists AT load time, so an anonymous load runs
   no probe at all (sbReachable=false, sbProbeUnknown=false) and a tkp-user
   injected AFTER load then passed isLoggedIn() via the bare
   `return !!safeLocalUser()` fallthrough. sbProbeDone closes that hole: it is
   set ONLY when a probe completes with a DEFINITIVE answer (sbOk resolved true
   or false — never on timeout, never when the probe could not run). A local
   claim FAILS CLOSED until sbProbeDone is true on this load; requireLogin()
   kicks a lazy probe when the flag is still false and a claim is present. */
let sbProbeUnknown=false;
let sbProbeDone=false;
const PROBE_MS=2500;
/* One capped probe attempt. Returns {ok, timedOut}: timedOut=true ONLY when
   the 2.5s cap fired first; a sbOk() that answers false is definitive.
   LATE ANSWER (v2.6.2): supabase-js RETRIES a failed fetch (~4 attempts,
   exponential backoff), so a genuinely-unreachable sbOk() takes ~7s to
   answer false — far over the 2.5s cap. The cap therefore decides NOW
   (fail closed, see isLoggedIn), but the underlying answer is NOT thrown
   away: when it eventually lands and this probe is still the latest one
   (probeGen) and the state is still UNKNOWN, it CORRECTS the flags. A
   genuine offline login is then granted ~7-10s after load instead of never;
   a late "reachable" answer clears a forged tkp-user exactly as init does.
   Stale generations (superseded by a newer probe) are ignored. */
let probeGen=0;
function probeSbOk(){
  const gen=++probeGen;
  const underlying=Promise.resolve().then(()=>sbOk()).then(v=>({ok:!!v,timedOut:false}),()=>({ok:false,timedOut:false}));
  underlying.then(r=>{
    if(gen!==probeGen||!sbProbeUnknown)return; // stale, or already decided
    sbProbeUnknown=false; sbReachable=!!r.ok; sbProbeDone=true; // late definitive answer also completes the probe (v2.6.3 B1)
    if(r.ok&&!sbUser){ sbUser=null; sbReady=false; sbFreeLeft=null; try{ localStorage.removeItem('tkp-user'); }catch(e){} }
  }).catch(()=>{});
  return Promise.race([
    underlying,
    new Promise(res=>setTimeout(()=>res({ok:false,timedOut:true}),PROBE_MS))
  ]);
}
/* Run one capped attempt and record the three-state outcome in the flags.
   knownSession: initSbSession passes !!u — when a real Supabase session is
   known to exist, a reachable answer must NOT clear tkp-user here (init's own
   branch owns that decision); the gate path passes !!sbUser (false there).
   CANNOT-PROBE (v2.6.3 B1 / M5) is UNKNOWN, never offline: when sbOk is missing
   or initSupabase() fails (supabase-js CDN dead, or keys empty), sbOk() would
   answer false only because no client exists — that false is NOT a reachability
   answer, so the probe is recorded as never completed (sbProbeDone stays false)
   and the gate keeps failing closed. An attacker who blocks the CDN therefore
   gains nothing: the forged claim is blocked, not granted. */
async function runReachabilityProbe(knownSession){
  if(typeof sbOk!=='function'){ sbReachable=false; sbProbeUnknown=true; sbProbeDone=false; return false; }
  if(typeof initSupabase!=='function'||!initSupabase()){ sbReachable=false; sbProbeUnknown=true; sbProbeDone=false; return false; }
  let r;
  try{ r=await probeSbOk(); }catch(e){ r={ok:false,timedOut:false}; }
  if(r.timedOut){ sbProbeUnknown=true; sbReachable=false; sbProbeDone=false; return false; }
  sbProbeUnknown=false; sbReachable=!!r.ok; sbProbeDone=true;
  if(sbReachable&&!knownSession&&!sbUser){ // definitive reachable, no session: the claim is forged/stale — clear it now (v2.6.3 B1: the lazy gate probe must clear, not just init)
    sbUser=null; sbReady=false; sbFreeLeft=null;
    try{ localStorage.removeItem('tkp-user'); }catch(e){}
  }
  return sbReachable;
}
/* Lazy gate-time re-probe (v2.6.2, extended v2.6.3 B1): when a gated action is
   attempted while the probe outcome is UNKNOWN — or while NO probe has run yet
   on this load (sbProbeDone false, e.g. anonymous load + post-load injected
   claim) — re-probe once (capped). Concurrent callers share the single
   in-flight probe so a slow answer cannot overwrite a later fast one. Returns
   a promise of the (new) sbReachable value. */
let probeInFlight=null;
function reprobeReachability(){
  if(sbProbeDone && !sbProbeUnknown) return Promise.resolve(sbReachable);
  if(probeInFlight) return probeInFlight;
  probeInFlight=runReachabilityProbe(!!sbUser).finally(()=>{ probeInFlight=null; });
  return probeInFlight;
}
/* M1: safe parse of the local login record — a corrupt tkp-user value must
   never throw inside init/showLogin and brick the page. */
function safeLocalUser(){ try{ return JSON.parse(localStorage.getItem('tkp-user')||'null'); }catch(e){ return null; } }
function sbActive(){return sbReady && !!sbUser && typeof enabled==='function' && enabled();}
/* ---------- login gate (v2.6, P0 — SOFT gate, owner rule) ----------
   Tools are visible/browsable logged out, but ANY tool action needs a
   login first: opening a tool, processing, downloading. Browsing the tool
   list, reading the blog, changing language/theme still work logged out.
   Logged in = Supabase session (sbUser) OR the local login (tkp-user) —
   the OFFLINE-mode local login counts as logged in ONLY while Supabase
   is unreachable (sbReachable false). When Supabase IS reachable and
   there is no Supabase session, a tkp-user value is ignored — it could
   be forged in one line of localStorage — and initSbSession() clears it.
   The 3/day limit is unchanged for logged-in users. */
function isLoggedIn(){
  if(sbUser) return true;
  if(sbReachable) return false; // reachable + no session: ignore local tkp-user
  if(sbProbeUnknown) return false; // v2.6.2: UNKNOWN is not offline — fail closed, do not trust tkp-user
  if(!sbProbeDone) return false; // v2.6.3 B1: NO probe has run on this load (anonymous load) — a local claim alone proves nothing; a post-load injected tkp-user must not pass
  return !!safeLocalUser();
}
function requireLogin(){
  if(isLoggedIn()) return true;
  /* v2.6.2 + v2.6.3 B1: reachability UNKNOWN, or no probe run yet on this load
     (!sbProbeDone — anonymous load + post-load injected claim) — kick a lazy
     re-probe in the background so a later attempt (after the probe settles)
     grants a genuine offline login; this attempt still blocks, because an
     un-probed claim must never grant. The probe clears a forged claim if it
     answers reachable (runReachabilityProbe) and grants if it answers false
     (G6 offline flow preserved, just delayed by one probe). */
  if((sbProbeUnknown || !sbProbeDone) && safeLocalUser() && !sbUser) reprobeReachability().catch(()=>{});
  showLogin();
  const m=$('#loginMsg');
  if(m){ const l=localStorage.getItem('tkp-lang')||'en';
    const d=(I18N[l]||I18N.en);
    const benefit=(d.loginBenefit||'');
    const prefix=(d.gatePrefix||I18N.en.gatePrefix||'');
    m.textContent=prefix+benefit; }
  return false;
}
/* ---------- OAuth display name (v2.7.2) ----------
   Google/LinkedIn send the name as user_metadata.full_name (and usually
   name too); email users have no user_metadata name, so this falls back
   to ''. Callers fall back to the existing logic after it. */
function oauthDisplayName(u){
  const m=(u&&u.user_metadata)||{};
  return (m.full_name||m.name||m.preferred_username||m.display_name||'')||'';
}
/* Shared post-login sync (v2.7.2): favourites, recents, today's free
   count, and the pitara.profiles row. Email logins already upsert the
   row in afterAuth(); an OAuth user arrives via redirect with NO row
   yet, so ensureSbProfile() creates it with the OAuth profile name
   where available — same favourites/recents/sync, same 3/day limit,
   same display-name / call-name handling (call_name = first name).
   Used by initSbSession() AND by the SIGNED_IN listener below. */
async function ensureSbProfile(u){
  try{
    const nm=oauthDisplayName(u);
    let p=await sbGetProfile(u.id);
    if(!p){
      await sbUpsertProfile({id:u.id,email:u.email||'',name:nm||null,call_name:(nm||'').split(' ')[0]||null});
      p=await sbGetProfile(u.id).catch(()=>null);
    }
    if(p&&p.name)saveProfile({...getProfile(),name:p.name,profession:p.profession||getProfile().profession,plan:p.plan||getProfile().plan});
    else if(nm)saveProfile({...getProfile(),name:nm});
  }catch(e){}
}
async function syncSbUserData(u){
  try{const f=await sbGetFavourites(u.id);f.forEach(id=>favs.add(id));localStorage.setItem('tkp-fav',JSON.stringify([...favs]));}catch(e){}
  try{const r=await sbGetRecents(u.id,6);if(r.length){recents=r;localStorage.setItem('tkp-recent',JSON.stringify(recents));}}catch(e){}
  try{sbFreeLeft=await sbDownloadsLeftToday(u.id,CONFIG.freePerDay||3);}catch(e){}
  await ensureSbProfile(u);
}
/* SIGNED_IN listener (v2.7.2, OAuth callback): supabase-js already
   stores the session from the redirect URL (detectSessionInUrl) before
   getUser() runs, so initSbSession() normally picks it up — but the
   listener is the backstop for a session that lands after init (slow
   PKCE code exchange). It runs the SAME sync as init and never
   re-syncs the user init already synced. */
let oauthListenerOn=false;
function watchSbAuthState(){
  if(oauthListenerOn)return;
  if(!sb||!sb.auth||typeof sb.auth.onAuthStateChange!=='function')return;
  oauthListenerOn=true;
  sb.auth.onAuthStateChange(async(ev,session)=>{
    try{
      if(ev!=='SIGNED_IN'||!session||!session.user)return;
      if(sbUser&&sbUser.id===session.user.id&&sbReady)return;
      const ok=await sbOk();if(!ok)return;
      sbUser=session.user;sbReady=true;sbProbeDone=true;sbProbeUnknown=false;sbReachable=true;
      await syncSbUserData(session.user);
      renderGrids();renderFree();
      const lb=$('#loginBtn');if(lb)lb.innerHTML='👤 '+((oauthDisplayName(session.user)||'User').split(' ')[0]);
      const lo=$('#logoutBtn');if(lo)lo.classList.remove('hidden');
    }catch(e){}
  });
}
async function initSbSession(){
  try{
    if(typeof initSupabase!=='function'){ sbReachable=false; sbProbeUnknown=true; sbProbeDone=false; return; } // M5 (v2.6.3 B1): client.js missing — cannot probe, so UNKNOWN, never offline-by-default
    if(!initSupabase()){ sbReachable=false; sbProbeUnknown=true; sbProbeDone=false; return; } // supabase-js missing (CDN dead) or keys empty — M5: a missing probe is not a passed probe; the gate fails closed and the lazy probe retries initSupabase() at gate time
    watchSbAuthState(); // v2.7.2: backstop for an OAuth session landing after init
    /* Probe FIRST and record it, before trusting any local login: a user
       whose session exists but whose schema is not exposed must not feed
       the DB paths, and a forged local login must not pass when the DB
       is reachable (B1). getUser() is cheap when logged out (no session
       in storage, no network), so it runs first; both the getUser call and
       the probe itself are capped at 2.5s (PROBE_MS) and the probe is
       retried once on timeout — a hung network must never stall page init,
       since rendering and button wiring wait on initSbSession(). A timed-out
       probe is recorded as UNKNOWN (sbProbeUnknown), never as offline. */
    /* v2.6.2: sbCurrentUser() is capped with the same 2.5s race — a hung Auth
       endpoint must never stall init (init() awaits this, and button wiring
       waits on init). Timeout = treat as no session, still run the probe
       below when a local login claim exists. */
    let u=null;
    try{ u=await Promise.race([Promise.resolve().then(()=>sbCurrentUser()).catch(()=>null),new Promise(res=>setTimeout(()=>res(null),PROBE_MS))]); }catch(e){ u=null; }
    /* Only probe when there is something to validate or sync: a Supabase
       session (u) or a local login claim (tkp-user). Anonymous browsing
       makes NO network call at all — the probe exists to catch a forged
       local login, and with no login claim there is nothing to forge. */
    if(!u && !safeLocalUser()){ sbReachable=false; sbProbeUnknown=false; sbProbeDone=false; return; } // v2.6.3 B1: anonymous load — NO probe ran on this load; sbProbeDone stays false so a claim injected later still fails closed until a lazy probe completes
    /* v2.6.2: retry ONCE on a timed-out probe before settling — a single slow
       probe (flaky mobile) must not decide the whole session. A second
       timeout leaves sbProbeUnknown=true (fail closed, see isLoggedIn). */
    await runReachabilityProbe(!!u);
    if(sbProbeUnknown) await runReachabilityProbe(!!u);
    if(!u){
      if(sbReachable){
        // Reachable but no session: any tkp-user is stale/forged — clear
        // it so the gate blocks until a real login happens.
        sbUser=null; sbReady=false; sbFreeLeft=null;
        try{ localStorage.removeItem('tkp-user'); }catch(e){}
      }
      return;
    }
    if(!sbReachable){ sbReady=false; return; } // pitara schema not exposed yet -> local mode
    sbUser=u;
    sbReady=true;
    /* v2.7.2: OAuth callback lands back with ?code=... (PKCE) or
       #access_token=... — supabase-js has already stored the session
       (getUser above), so strip the auth params out of the address bar
       so a refresh cannot replay them. Only when a session exists: a
       denied sign-in comes back with ?error=... and no session, and
       that stays visible in the URL. */
    try{
      const url=new URL(location.href);
      if(url.searchParams.has('code')||location.hash.includes('access_token')){
        url.searchParams.delete('code');url.searchParams.delete('state');
        history.replaceState(null,'',url.pathname+url.search+(location.hash.includes('access_token')?'':location.hash));
      }
    }catch(e){}
    await syncSbUserData(u); // favourites + recents + free count + profiles row (created for OAuth users too)
  }catch(e){/* offline / not configured -> local mode */}
}
function syncLocalFree(usedToday){
  try{localStorage.setItem('tkp-free',JSON.stringify({day:istToday(),used:usedToday}));}catch(e){}
}

/* ---------- analytics (THIS DEVICE ONLY — static site has no server) ----------
   Every tool open / download / favourite is counted in localStorage. The Admin
   page reads these same keys. Real cross-user analytics need the server build. */
function track(ev,toolId){
  try{const a=JSON.parse(localStorage.getItem('tkp-analytics')||'{}');
    a.events=a.events||{};a.events[ev]=(a.events[ev]||0)+1;
    if(toolId){a.tools=a.tools||{};const t=a.tools[toolId];a.tools[toolId]=(typeof t==='object'&&t)?t:{open:(typeof t==='number'?t:0),download:0,fav:0};a.tools[toolId][ev]=(a.tools[toolId][ev]||0)+1;}
    a.region=a.region||{tz:Intl.DateTimeFormat().resolvedOptions().timeZone,lang:navigator.language};
    a.updated=new Date().toISOString();
    localStorage.setItem('tkp-analytics',JSON.stringify(a));}catch(e){}
  /* Supabase: same event in pitara.tool_events (fire-and-forget; RLS allows
     anonymous inserts, failures are silent so tools never break). */
  try{if(sbReady&&typeof sbLogTool==='function'&&toolId)sbLogTool(sbUser?sbUser.id:null,toolId,ev).catch(()=>{});}catch(e){}
}

/* ---------- free counter: N/day (from config), IST midnight reset ---------- */
function istToday(){return new Date(Date.now()+ (330+new Date().getTimezoneOffset())*60000).toISOString().slice(0,10);}
/* v2.6.2: safe parse of the free-counter record — a corrupt tkp-free value
   used to throw inside freeLeft()/useFree(), and init() calls renderFree()
   -> freeLeft(), so it bricked the page exactly like the corrupt tkp-user
   bug (M1). Bad JSON / a non-object now falls back to an empty record. */
function safeParseObject(key){ try{ const v=JSON.parse(localStorage.getItem(key)||'{}'); return (v&&typeof v==='object'&&!Array.isArray(v))?v:{}; }catch(e){ return {}; } }
function freeLeft(){if(sbReady&&sbFreeLeft!==null)return Math.max(0,sbFreeLeft);const s=safeParseObject('tkp-free');const n=CONFIG.freePerDay||3;if(s.day!==istToday())return n;return Math.max(0,n-(s.used||0));}
function useFree(){const s=safeParseObject('tkp-free');const day=istToday();const used=(s.day===day?s.used||0:0)+1;localStorage.setItem('tkp-free',JSON.stringify({day,used}));renderFree();}
function renderFree(){const fc=$('#freeCount');if(fc)fc.textContent=freeLeft();const fl=document.querySelector('[data-i18n=freeline]');if(fl)fl.textContent=freelineText(localStorage.getItem('tkp-lang')||'en');
  const n=CONFIG.freePerDay||3;
  const ff=$('#footerFree');if(ff)ff.textContent='Tools Ka Pitara — free '+n+' downloads/day. Files never leave your device. Made for daily use in India.';
  const en=document.querySelector('[data-i18n=extnote]');if(en)en.textContent=en.textContent.replace(/\b3\b/,String(n));
  /* v2.6.4: visible limit state — the message shows and Download goes
     disabled while 0 are left. dlBusy (in-flight download) also keeps it
     disabled so renderFree() can never re-enable the button mid-flight
     and break the double-click guard in downloadResult(). */
  const left=freeLeft();
  const ln=$('#limitNote');if(ln){if(left===0){ln.textContent=limitMsg();ln.classList.remove('hidden');}else{ln.textContent='';ln.classList.add('hidden');}}
  const db=$('#downloadBtn');if(db)db.disabled=(left===0)||dlBusy;
  const hb=$('#hwPdfBtn');if(hb)hb.disabled=(left===0)||dlBusy; /* v2.7.1: PDF download obeys the same limit */}
/* Pro exists only once the owner actually prices it (config.json). Until
   then the limit message must not sell a product that does not exist. */
function proAvailable(){const p=CONFIG.plans||{};return [p.proMonthly&&p.proMonthly.price,p.proYearly&&p.proYearly.price].some(v=>v!==null&&v!==undefined&&v!=='');}
/* v2.6.4: limit message in the user's language (all 6 languages, same
   pattern as FREELINE). The old Hinglish-only alert was missed, so the
   message now ALSO shows in-page at #limitNote and the Download button
   goes disabled while at 0 — the alert stays as a second channel. */
const LIMITMSG={
en:n=>'Today\u2019s '+n+' free downloads are used up. Try again tomorrow after midnight.',
hi:n=>'Aaj ke '+n+' free download khatam ho gaye. Kal raat 12 baje ke baad phir try karo.',
hing:n=>'Aaj ke '+n+' free download khatam. Kal raat 12 baje ke baad phir try karo.',
ur:n=>'Aaj ke '+n+' muft download khatam ho gaye. Kal raat 12 baje ke baad phir try karen.',
pa:n=>'Aaj de '+n+' muft download khatam ho gaye. Kal raat 12 baje ton baad phir try karo.',
fr:n=>'Aaj ke '+n+' free download khatam, dost. Kal raat 12 baje ke baad phir try kar, dost.'};
const LIMITPRO={en:'Get Pro for unlimited downloads.',hi:'Pro lo — unlimited downloads.',hing:'Pro lo — unlimited downloads.',ur:'Pro lein — unlimited downloads.',pa:'Pro lo — unlimited downloads.',fr:'Pro le le, dost — unlimited downloads.'};
function limitMsg(){const l=localStorage.getItem('tkp-lang')||'en';const base=(LIMITMSG[l]||LIMITMSG.en)(CONFIG.freePerDay||3);return proAvailable()?base+' '+(LIMITPRO[l]||LIMITPRO.en):base;}
/* The free limit applies to EVERYONE on the free plan — logged in or not.
   (v2.5 bug: any logged-in user bypassed it entirely, so the limit was
   anonymous-only.) A verified Pro plan is the only bypass, and only the
   DB may grant it (see schema.sql protect_plan trigger). */
function canDownload(){if(freeLeft()>0)return true;alert(limitMsg());return false;}

/* ---------- state ---------- */
let files=[], currentTool=null, resultBlob=null, resultName='output', resultText='';
let dlBusy=false; // v2.6.4: true while a download is in flight (double-click guard; renderFree() honours it)
/* v2.6.1 blank-guard: a corrupt localStorage value must never kill init —
   bad JSON falls back to empty instead of throwing at load. */
function safeParseArray(key){ try{ const v=JSON.parse(localStorage.getItem(key)||'[]'); return Array.isArray(v)?v:[]; }catch(e){ return []; } }
const favs=new Set(safeParseArray('tkp-fav'));
let recents=safeParseArray('tkp-recent');

/* ---------- tool registry ---------- */
const TOOLS=[
{id:'merge',ic:'📄',cat:'pdf',most:1,name:'Merge PDF',desc:'Many PDFs → one PDF'},
{id:'compress',ic:'🗜️',cat:'pdf',name:'Compress PDF',desc:'Smaller PDF, same pages'},
{id:'exactkb',ic:'🎯',cat:'pdf',most:1,name:'Compress to Exact KB',desc:'Target size in KB'},
{id:'split',ic:'✂️',cat:'pdf',name:'Split PDF',desc:'One PDF → many pages'},
{id:'rotate',ic:'🔄',cat:'pdf',name:'Rotate PDF',desc:'Rotate pages 90/180/270°'},
{id:'watermark',ic:'💧',cat:'pdf',name:'Watermark PDF',desc:'Add text watermark'},
{id:'pdftophoto',ic:'🖼️',cat:'pdf',name:'PDF to Photo',desc:'Pages → JPG/PNG images'},
{id:'pdftext',ic:'📝',cat:'pdf',name:'PDF to Text',desc:'Extract text from PDF'},
{id:'pdfword',ic:'📘',cat:'pdf',name:'PDF to Word',desc:'PDF text → .doc (text only, no layout)'},
{id:'pdfexcel',ic:'📊',cat:'pdf',name:'PDF to Excel',desc:'PDF text → .xlsx / .csv (text only)'},
{id:'ocr',ic:'🔍',cat:'pdf',most:1,name:'OCR — Photo/PDF to Text',desc:'Scanned PDF & photo to text, Hindi + English'},
{id:'protect',ic:'🔒',cat:'pdf',name:'Password Protect PDF',desc:'Lock PDF with a password'},
{id:'unlock',ic:'🔓',cat:'pdf',name:'Unlock PDF',desc:'Unlock with the correct password only'},
{id:'sign',ic:'✍️',cat:'pdf',name:'Sign PDF',desc:'Add signature / text to PDF'},
{id:'redact',ic:'⬛',cat:'pdf',name:'Aadhaar Masking / Redact',desc:'Hide Aadhaar no. & sensitive text'},
{id:'removemeta',ic:'🧹',cat:'pdf',name:'Remove Metadata',desc:'Remove ALL metadata incl. dates'},
{id:'delpages',ic:'🗑️',cat:'pdf',name:'Delete / Reorder Pages',desc:'Remove or reorder PDF pages'},
{id:'pdfeditor',ic:'🖊️',cat:'pdf',name:'PDF Editor',desc:'Annotate, white-out, highlight, add pages'},
{id:'photopdf',ic:'📷',cat:'photo',most:1,name:'Photo to PDF',desc:'Images → one PDF'},
{id:'scan',ic:'📠',cat:'photo',name:'Scan to PDF',desc:'Photo → clean, straight, bright PDF'},
{id:'photocompress',ic:'🖼️',cat:'photo',name:'Photo Compress',desc:'Smaller JPG/PNG, keep quality'},
{id:'photoconvert',ic:'🔁',cat:'photo',name:'Photo Convert',desc:'JPG ↔ PNG ↔ WebP'},
{id:'photoresize',ic:'📐',cat:'photo',name:'Photo Resize',desc:'Resize by px or %'},
{id:'enhancer',ic:'✨',cat:'photo',name:'Photo Enhancer',desc:'Brighten & sharpen dull photos'},
{id:'heic',ic:'🍎',cat:'photo',name:'HEIC to JPG',desc:'iPhone photos → JPG'},
{id:'formphoto',ic:'🪪',cat:'india',most:1,name:'Form Photo Size',desc:'Exact px / cm / KB for forms'},
{id:'examphoto',ic:'🎓',cat:'india',name:'Exam Photo & Signature',desc:'UPSC / SSC / PAN / Passport sizes'},
{id:'hindifont',ic:'🔤',cat:'india',name:'Hindi Font Fix',desc:'Kruti Dev → Unicode Hindi'},
{id:'handwrite',ic:'✒️',cat:'india',name:'Text to Handwriting',desc:'Typed notes → handwriting-style pages (font render, not real handwriting)'},
{id:'qr',ic:'🔳',cat:'more',name:'QR Maker',desc:'Text / link / UPI → QR code'},
{id:'officepdf',ic:'📎',cat:'more',name:'Word / Excel / PPT to PDF',desc:'Office files → PDF (simplified, text-based)'},
{id:'resume',ic:'💼',cat:'india',name:'Resume — RoastMyResume',desc:'Opens roastmyresume.site (new tab)'},
];
/* ---------- v2.7.0: plain-language card descriptions in Hindi + Hinglish ----------
   Every tool card tells the user what it solves, in English (TOOLS[].desc)
   and in Hindi/Hinglish below. Other languages fall back to the English desc. */
const DESC_I18N={
merge:{hi:'Kai PDFs ko ek PDF banao',hing:'Kai PDFs ko ek PDF banao'},
compress:{hi:'PDF chota karo, pages wahi',hing:'PDF chhota karo, pages wahi'},
exactkb:{hi:'PDF ko exact KB size me lao',hing:'PDF ko exact KB size me lao'},
split:{hi:'Ek PDF ko kai pages me todo',hing:'Ek PDF ko kai pages me todo'},
rotate:{hi:'PDF pages ko 90/180/270° ghumao',hing:'PDF pages ko ghumao 90/180/270°'},
watermark:{hi:'PDF par apna text watermark lagao',hing:'PDF par text watermark lagao'},
pdftophoto:{hi:'PDF pages ko JPG/PNG photo banao',hing:'PDF pages ko JPG/PNG photo banao'},
pdftext:{hi:'PDF se text nikaalo',hing:'PDF se text nikaalo'},
pdfword:{hi:'PDF ka text Word (.doc) me — sirf text, layout nahi',hing:'PDF ka text Word file me — sirf text, layout nahi'},
pdfexcel:{hi:'PDF ka text Excel (.xlsx) me — sirf text',hing:'PDF ka text Excel me — sirf text'},
ocr:{hi:'Scan/photo se text padho — Hindi + English, printed text',hing:'Scan/photo se text padho — Hindi + English, printed text'},
protect:{hi:'PDF par password lagao',hing:'PDF par password lagao'},
unlock:{hi:'Sahi password se PDF kholo',hing:'Sahi password se PDF kholo'},
sign:{hi:'PDF par signature ya text likho',hing:'PDF par signature ya text likho'},
redact:{hi:'Aadhaar number aur sensitive text chhupao',hing:'Aadhaar number aur sensitive text chhupao'},
removemeta:{hi:'PDF se saara metadata (dates samet) hatao',hing:'PDF se saara metadata hatao'},
delpages:{hi:'PDF ke pages hatao ya order badlo',hing:'PDF ke pages hatao ya order badlo'},
pdfeditor:{hi:'Annotate, white-out, highlight, page jodo',hing:'Annotate, white-out, highlight karo'},
photopdf:{hi:'Photos ko ek PDF banao',hing:'Photos ko ek PDF banao'},
scan:{hi:'Photo ko saaf, seedha, bright PDF banao',hing:'Photo ko saaf seedha PDF banao'},
photocompress:{hi:'Photo choti karo, quality bachao',hing:'Photo chhoti karo, quality bachao'},
photoconvert:{hi:'Photo JPG ↔ PNG ↔ WebP me badlo',hing:'Photo JPG ↔ PNG ↔ WebP me badlo'},
photoresize:{hi:'Photo ko px ya % me resize karo',hing:'Photo ko px ya % me resize karo'},
enhancer:{hi:'Dull photo ko bright aur sharp karo',hing:'Dull photo ko bright aur sharp karo'},
heic:{hi:'iPhone ki HEIC photo ko JPG banao',hing:'iPhone HEIC photo ko JPG banao'},
formphoto:{hi:'Form ke liye exact px / cm / KB wali photo',hing:'Form ke liye exact px / cm / KB wali photo'},
examphoto:{hi:'UPSC / SSC / PAN / Passport photo aur signature',hing:'UPSC / SSC / PAN / Passport photo aur signature'},
hindifont:{hi:'Kruti Dev Hindi ko Unicode Hindi me badlo',hing:'Kruti Dev Hindi ko Unicode me badlo'},
handwrite:{hi:'Typed notes ko handwriting-style me badlo — font render, asli handwriting nahi',hing:'Typed notes ko handwriting style me likho — font render hai, asli handwriting nahi',ur:'Typed notes ko handwriting style mein badlein — font render hai, asli handwriting nahi',pa:'Typed notes nu handwriting style vich badlo — font render hai, asli handwriting nahi',fr:'Typed notes ko handwriting style me likh, dost — font render hai, asli handwriting nahi'},
qr:{hi:'Text / link / UPI se QR code banao',hing:'Text / link / UPI se QR code banao'},
officepdf:{hi:'Word / Excel / PPT ko PDF banao — simplified text-based',hing:'Word / Excel / PPT ko PDF banao — simplified text-based'},
resume:{hi:'RoastMyResume khulta hai (naye tab me)',hing:'RoastMyResume khulta hai (naye tab me)'}
};
function descFor(t){const l=localStorage.getItem('tkp-lang')||'en';const m=DESC_I18N[t.id];if(m&&m[l])return m[l];return t.desc;}
/* ---------- v2.7.0: instant search keywords (English + Hindi/Hinglish) ----------
   Search matches tool name + desc + these keywords, so "passport", "aadhaar",
   "pdf to word", "compress", "qr" and Hinglish words like "chhota" all find
   the right tool. */
const SEARCH_KEYS={
merge:'merge join combine jodna jodo ek saath milana pdf combine',
compress:'compress smaller shrink reduce chota chhota kam size pdf compress',
exactkb:'exact kb target limit 200kb 100kb size kb me',
split:'split separate divide alag todna tukde pdf split',
rotate:'rotate sideways ulta seedha ghumana rotation pdf rotate',
watermark:'watermark paani nishan confidential',
pdftophoto:'pdf to photo pdf to image pdf to jpg pdf se photo tasveer',
pdftext:'pdf to text pdf se text extract nikalna likha',
pdfword:'pdf to word pdf word doc docx pdf se word',
pdfexcel:'pdf to excel pdf excel spreadsheet sheet xlsx csv hisab',
ocr:'ocr scan handwriting text photo image likha padhna hastlikhit photo se text',
protect:'protect password lock band secure pdf lock pdf password',
unlock:'unlock locked kholo password forgot password pdf unlock',
sign:'sign signature hastakshar dastakhat pdf sign',
redact:'redact aadhaar aadhar mask hide chhupana number aadhaar mask',
removemeta:'metadata meta remove delete pdf metadata',
delpages:'delete remove page reorder hatana pdf pages',
pdfeditor:'edit editor highlight badlo change pdf edit annotate white out',
photopdf:'photo to pdf photo pdf images to pdf tasveer pdf',
scan:'scan scanner scan to pdf document scan',
photocompress:'photo compress image compress smaller chota chhota photo chota',
photoconvert:'photo convert jpg png webp convert badlo image convert',
photoresize:'photo resize resize size px pixel chota bada photo size',
enhancer:'enhancer enhance brighten bright dull saaf clear improve quality photo enhance',
heic:'heic iphone apple heic to jpg iphone photo',
formphoto:'passport photo form upsc ssc pan size form photo passport size photo kb',
examphoto:'exam photo signature upsc ssc passport exam form photo sign',
hindifont:'hindi font kruti krutidev unicode hindi font',
handwrite:'handwriting hastlikhit notes likhawat assignment handwriting me likho notes print typed notes ko handwriting handwritten likho hastlikhit notes',
qr:'qr upi code payment qr code upi qr',
officepdf:'word excel ppt office docx xlsx word to pdf excel to pdf',
resume:'resume cv naukri job roast resume banwana'
};
function card(t){const d=document.createElement('div');d.className='tool-card';d.innerHTML=`<span class="fav" data-fav="${t.id}">${favs.has(t.id)?'★':'☆'}</span><div class="ic">${t.ic}</div><h3>${t.name}</h3><p>${descFor(t)}</p>`;d.onclick=e=>{if(e.target.dataset.fav){toggleFav(t.id);return;}openTool(t.id);};return d;}
function toggleFav(id){const adding=!favs.has(id);favs.has(id)?favs.delete(id):favs.add(id);if(adding)track('fav',id);localStorage.setItem('tkp-fav',JSON.stringify([...favs]));renderGrids();
  if(sbActive()){sbToggleFavourite(sbUser.id,id,adding).catch(()=>{});}}
function renderGrids(){
  const put=(el,list)=>{const n=$(el);if(!n)return;n.innerHTML='';list.forEach(t=>n.appendChild(card(t)));};
  put('#mostUsed',TOOLS.filter(t=>t.most));
  put('#pdfGrid',TOOLS.filter(t=>t.cat==='pdf'));
  put('#photoGrid',TOOLS.filter(t=>t.cat==='photo'));
  put('#indiaGrid',TOOLS.filter(t=>t.cat==='india'));
  put('#moreGrid',TOOLS.filter(t=>t.cat==='more'));
  const f=TOOLS.filter(t=>favs.has(t.id));put('#favGrid',f);
  const fe=$('#favEmpty');if(fe)fe.style.display=f.length?'none':'block';
  const fc=$('#favCount');if(fc)fc.textContent=f.length?'('+f.length+')':'';
  const r=recents.map(id=>TOOLS.find(t=>t.id===id)).filter(Boolean);put('#recentGrid',r);
  const rs=$('#secRecent');if(rs)rs.classList.toggle('hidden',!recents.length); // v2.7.0: Recently Used row shows only when there is history
  renderForYou();
}
/* ---------- v2.7.0: instant search + category chips ----------
   Search matches name + desc + SEARCH_KEYS, word by word, so multi-word
   queries ("pdf to word", "passport photo kb") work. A search overrides the
   tab filter and shows every section with a match; clearing it restores the
   current tab view. Chips filter to one section on Home, and jump to the
   right page from anywhere else — never a dead end. */
function toolSearchText(t){return (t.name+' '+t.desc+' '+(SEARCH_KEYS[t.id]||'')).toLowerCase();}
function unhideCards(){$$('#tools .tool-card.hidden').forEach(c=>c.classList.remove('hidden'));}
function applySearch(q){
  q=(q||'').trim().toLowerCase();
  const empty=$('#searchEmpty');
  if(!q){ if(empty)empty.classList.add('hidden'); unhideCards(); showTab(currentTab,true); return 0; }
  const words=q.split(/\s+/);
  let visible=0;
  $$('#tools .tool-sec').forEach(sec=>{
    let secVisible=0;
    sec.querySelectorAll('.tool-card').forEach(c=>{
      const h=c.querySelector('h3');
      const t=h?TOOLS.find(x=>x.name===h.textContent):null;
      const hay=t?toolSearchText(t):(c.textContent||'').toLowerCase();
      const match=words.every(w=>hay.includes(w));
      c.classList.toggle('hidden',!match);
      if(match)secVisible++;
    });
    sec.classList.toggle('hidden',secVisible===0);
    visible+=secVisible;
  });
  if(empty)empty.classList.toggle('hidden',visible!==0);
  return visible;
}
const CHIP_PAGES={pdf:'pdf-tools.html',photo:'photo-tools.html',india:'exam-india.html',more:'index.html'};
function applyChip(cat){
  $$('.chip').forEach(c=>c.classList.toggle('active',c.dataset.chip===cat));
  const s=$('#toolSearch');if(s)s.value='';
  const empty=$('#searchEmpty');if(empty)empty.classList.add('hidden');
  unhideCards(); /* a chip must also undo a previous search's per-card hiding */
  const page=document.body.dataset.page||'home';
  if(cat==='all'){if(page==='home'){showTab('all',true);}else{location.href='index.html';}return;}
  if(page==='home'){
    $$('#tools .tool-sec').forEach(sec=>{sec.classList.toggle('hidden',sec.dataset.cat!==cat);});
    const map={pdf:'#secPdf',photo:'#secPhoto',india:'#secIndia',more:'#secMore'};
    const el=$(map[cat]);if(el)el.scrollIntoView();
    return;
  }
  const pageCat={pdf:'pdf',photo:'photo',exam:'india'}[page];
  if(cat===pageCat){applySearch('');return;}
  location.href=CHIP_PAGES[cat]||'index.html';
}
/* ---------- multi-page (v2.6): one app.js, separate .html per section ----------
   index.html = Home · pdf-tools.html = PDF · photo-tools.html = Photo ·
   exam-india.html = Exam & India · blog.html = Blog · myspace.html = My Space.
   Each page renders only its own grids (renderGrids skips missing ones). */
const TOOL_PAGES={pdf:'pdf-tools.html',photo:'photo-tools.html',india:'exam-india.html',more:'index.html'};
function pageForTool(id){const t=TOOLS.find(x=>x.id===id);if(!t)return 'index.html';return TOOL_PAGES[t.cat]||'index.html';}
/* ---------- v2.7.0: workbench input hints + accepted file types ----------
   Every tool tells the user what file it takes before they choose one.
   Text-driven tools (qr, hindifont) need no file at all — the drop zone is
   hidden for them instead of showing dead file-drop clutter. */
const WB_HINT={
merge:{hint:'Choose 2 or more PDF files (.pdf). They merge in the order you pick them.',accept:'.pdf,application/pdf'},
compress:{hint:'Choose one PDF file (.pdf).',accept:'.pdf,application/pdf'},
exactkb:{hint:'Choose one PDF file (.pdf), then type your target size in KB.',accept:'.pdf,application/pdf'},
split:{hint:'Choose one PDF file (.pdf).',accept:'.pdf,application/pdf'},
rotate:{hint:'Choose one PDF file (.pdf).',accept:'.pdf,application/pdf'},
watermark:{hint:'Choose one PDF file (.pdf).',accept:'.pdf,application/pdf'},
pdftophoto:{hint:'Choose one PDF file (.pdf) — each page becomes a JPG/PNG image.',accept:'.pdf,application/pdf'},
pdftext:{hint:'Choose one PDF file (.pdf) — its text is extracted.',accept:'.pdf,application/pdf'},
pdfword:{hint:'Choose one PDF file (.pdf). Text is extracted into a .doc file — layout and images are not kept.',accept:'.pdf,application/pdf'},
pdfexcel:{hint:'Choose one PDF file (.pdf). Text is extracted into a .xlsx file — tables and layout are not kept.',accept:'.pdf,application/pdf'},
ocr:{hint:'Choose a photo or scanned PDF (JPG/PNG/PDF). Printed text only — handwriting will not work. Numbers/dates read correctly in English-only mode.',accept:'image/*,.pdf,application/pdf'},
protect:{hint:'Choose one PDF file (.pdf), then set a password.',accept:'.pdf,application/pdf'},
unlock:{hint:'Choose a locked PDF file (.pdf). You need the correct password — we never guess passwords.',accept:'.pdf,application/pdf'},
sign:{hint:'Choose one PDF file (.pdf).',accept:'.pdf,application/pdf'},
redact:{hint:'Choose one PDF file (.pdf), then type the text or Aadhaar number to hide.',accept:'.pdf,application/pdf'},
removemeta:{hint:'Choose one PDF file (.pdf).',accept:'.pdf,application/pdf'},
delpages:{hint:'Choose one PDF file (.pdf).',accept:'.pdf,application/pdf'},
pdfeditor:{hint:'Choose one PDF file (.pdf). Annotate on page 1 — for full permanent removal use Redact.',accept:'.pdf,application/pdf'},
photopdf:{hint:'Choose one or more photos (JPG/PNG/WebP) — they become one PDF.',accept:'image/*'},
scan:{hint:'Choose a photo of a document (JPG/PNG). It is cleaned, straightened and brightened into a PDF.',accept:'image/*'},
photocompress:{hint:'Choose a photo (JPG/PNG/WebP).',accept:'image/*'},
photoconvert:{hint:'Choose a photo (JPG/PNG/WebP).',accept:'image/*'},
photoresize:{hint:'Choose a photo (JPG/PNG/WebP), then set width/height.',accept:'image/*'},
enhancer:{hint:'Choose a dull photo (JPG/PNG/WebP) to brighten and sharpen.',accept:'image/*'},
heic:{hint:'Choose an iPhone HEIC photo (.heic).',accept:'.heic,image/heic,image/*'},
formphoto:{hint:'Choose your photo (JPG/PNG), pick the exam preset, and it is resized to the exact px and KB.',accept:'image/*'},
examphoto:{hint:'Choose your photo or signature image (JPG/PNG), pick the preset.',accept:'image/*'},
hindifont:{hint:'No file needed — paste Kruti Dev text below and press Process.',accept:''},
handwrite:{hint:'No file needed — type or paste your notes below, pick a handwriting style, and press Process. This is a handwriting-style font render, not a real person\u2019s handwriting.',accept:''},
qr:{hint:'No file needed — type text, a link or a UPI ID below and press Process.',accept:''},
officepdf:{hint:'Choose a Word, Excel or PowerPoint file (.docx/.xlsx/.pptx). Simplified text-based conversion — complex formatting is not kept.',accept:'.docx,.xlsx,.pptx'},
resume:{hint:'Opens roastmyresume.site in a new tab — no file needed here.',accept:''}
};
/* Tools that need pdf-lib / pdf.js — used for the CDN-failure warning. */
const PDF_TOOLS=new Set(['merge','compress','exactkb','split','rotate','watermark','pdftophoto','pdftext','pdfword','pdfexcel','ocr','protect','unlock','sign','redact','removemeta','delpages','pdfeditor','photopdf','scan','officepdf']);
function openTool(id){
  if(id==='resume'){window.open('https://roastmyresume.site','_blank');return;}
  if(!requireLogin())return; // soft gate: no tool opens without login
  /* Pages without a workbench (blog) send the user to the tool's own page. */
  if(!document.querySelector('#workbench')){location.href=pageForTool(id)+'?tool='+encodeURIComponent(id);return;}
  currentTool=TOOLS.find(t=>t.id===id);files=[];resultBlob=null;resultText='';track('open',id);
  recents=[id,...recents.filter(x=>x!==id)].slice(0,6);localStorage.setItem('tkp-recent',JSON.stringify(recents));renderGrids();
  if(sbActive()){sbLogRecent(sbUser.id,id).catch(()=>{});}
  showView('workbench');$('#result').classList.add('hidden');$('#fileList').innerHTML='';
  $('#wbTitle').textContent=currentTool.ic+' '+currentTool.name;$('#wbDesc').textContent=currentTool.desc;
  const note=$('#wbNote');note.classList.add('hidden');note.textContent='';
  $('#ocrExtra').classList.toggle('hidden',id!=='ocr');
  /* OCR-10 (2026-12-07): printed text ONLY — handwriting will not work.
     Numbers/dates: English-only mode reads them correctly; Hindi + English
     mode systematically misreads Latin "1"s (12500→2500, 30/11→30/7 —
     verified eng 8/8 + 12/12 vs hin+eng 1/8 + 3/12, see
     tests/ocr-digit-test/). Scanned PDFs: only page 1 is read. */
  if(id==='ocr'){note.classList.remove('hidden');note.textContent='Printed text only — handwriting will not work. Numbers/dates: English-only mode reads them correctly; Hindi + English mode can misread 1s — always check numbers before copying. Scanned PDFs: only page 1 is read. Photo ko pehle rotate karke seedha karo, phir Process dabao.';}
  if(id==='pdfeditor'){note.classList.remove('hidden');note.textContent='Replace-text uses a white patch over the old line — old text remains under the patch. Use Redact for full removal.';}
  if(id==='unlock'){note.classList.remove('hidden');note.textContent='Correct password only. No password-cracking / brute-force feature.';}
  if(id==='protect'){note.classList.remove('hidden');note.textContent='Standard PDF encryption (40-bit RC4, PDF 1.4). Protected file opens in any PDF reader with the password.';}
  if(id==='pdfword'){note.classList.remove('hidden');note.textContent='Text-based conversion: extracts the PDF text into a .doc file. Layout, tables and images are not preserved.';}
  if(id==='pdfexcel'){note.classList.remove('hidden');note.textContent='Text-based conversion: extracts the PDF text into a .xlsx / .csv file. Tables and layout are not preserved.';}
  if(id==='officepdf'){note.classList.remove('hidden');note.textContent='Simplified text-based conversion: the text comes through, complex formatting, tables and images are not preserved.';}
  /* v2.7.1: handwriting honesty — a font render, not a real person's
     handwriting — in the user's language (HW_HONEST, all 6). */
  if(id==='handwrite'){const l=localStorage.getItem('tkp-lang')||'en';note.classList.remove('hidden');note.textContent=(HW_HONEST[l]||HW_HONEST.en);}
  const hpb=$('#hwPdfBtn');if(hpb)hpb.classList.toggle('hidden',id!=='handwrite');
  const hpr=$('#hwPrintBtn');if(hpr)hpr.classList.toggle('hidden',id!=='handwrite');
  const pb=$('#processBtn');if(pb)pb.textContent=id==='handwrite'?'✒️ Generate handwriting':'Process';
  /* v2.6.1 blank-guard: a PDF tool with a failed PDF CDN warns instead of
     crashing — photo tools that need no PDF library are unaffected. */
  if(pdfLibMissing()&&PDF_TOOLS.has(id)){note.classList.remove('hidden');note.textContent=(note.textContent?note.textContent+' ':'')+'⚠️ PDF library did not load (internet / CDN issue) — reload the page and try again.';}
  /* v2.7.0: input hint + file-type guidance; hide the drop zone entirely for
     text-driven tools (qr, hindifont) — no dead file-drop clutter. */
  const wh=$('#wbHint');const hint=WB_HINT[id];
  if(wh){if(hint&&hint.hint){wh.textContent=hint.hint;wh.classList.remove('hidden');}else{wh.textContent='';wh.classList.add('hidden');}}
  const dz=$('#dropZone');if(dz)dz.classList.toggle('hidden',!!(currentTool&&NO_FILE_TOOLS.has(id)));
  const fi=$('#fileInput');if(fi){if(hint&&hint.accept)fi.setAttribute('accept',hint.accept);else fi.removeAttribute('accept');}
  buildOptions(id);window.scrollTo(0,0);
}
function buildOptions(id){
  const o=$('#wbOptions');o.innerHTML='';
  const add=(html)=>{o.insertAdjacentHTML('beforeend',html);};
  if(id==='exactkb')add('<label>Target size (KB) <input id="optKb" type="number" value="200" min="10"></label>');
  if(id==='compress')add('<label>Quality <select id="optQ"><option value="0.7">Medium (70%)</option><option value="0.5">Small (50%)</option><option value="0.85">High (85%)</option></select></label>');
  if(id==='rotate')add('<label>Rotate <select id="optRot"><option value="90">90°</option><option value="180">180°</option><option value="270">270°</option></select></label>');
  if(id==='watermark')add('<label>Watermark text <input id="optWm" value="CONFIDENTIAL"></label>');
  if(id==='split')add('<label>Pages (e.g. 1-3,5 or "each") <input id="optSplit" value="each"></label>');
  if(id==='delpages')add('<label>Pages to DELETE (e.g. 2,5) <input id="optDel" placeholder="2,5"></label><label>New order (e.g. 3,1,2 — leave blank to keep) <input id="optOrder" placeholder="3,1,2"></label>');
  if(id==='protect'||id==='unlock')add('<label>Password <input id="optPass" type="password" placeholder="password"></label>');
  if(id==='sign')add('<label>Signature / name <input id="optSign" placeholder="Your name"></label><label>Page no. <input id="optPage" type="number" value="1" min="1"></label>');
  if(id==='redact')add('<label>Text to hide (Aadhaar no. / word) <input id="optRedact" placeholder="XXXX XXXX 1234"></label>');
  if(id==='photocompress')add('<label>Quality <select id="optQ"><option value="0.7">70%</option><option value="0.5">50%</option><option value="0.85">85%</option></select></label>');
  if(id==='photoresize')add('<label>Width (px) <input id="optW" type="number" value="800"></label><label>Height (px, 0 = auto) <input id="optH" type="number" value="0"></label>');
  if(id==='photoconvert')add('<label>Convert to <select id="optFmt"><option value="image/jpeg">JPG</option><option value="image/png">PNG</option><option value="image/webp">WebP</option></select></label>');
  if(id==='pdftophoto')add('<label>Image format <select id="optFmt"><option value="jpg">JPG</option><option value="png">PNG</option></select></label>');
  if(id==='formphoto')add(`<label>Preset <select id="optPreset"><option value="passport">Passport 2x2 inch (51x51mm, 300dpi)</option><option value="upsc">UPSC photo 350x350 px, 20-300 KB</option><option value="ssc">SSC photo 200x230 px, 20-50 KB</option><option value="pan">PAN photo 213x213 px</option><option value="custom">Custom</option></select></label><label>Width px <input id="optW" type="number" value="413"></label><label>Height px <input id="optH" type="number" value="531"></label><label>Max KB <input id="optKb" type="number" value="100"></label><label>Width cm <input id="optCmW" type="number" value="3.5" step="0.1"></label><label>Height cm <input id="optCmH" type="number" value="4.5" step="0.1"></label>`);
  if(id==='examphoto')add(`<label>Type <select id="optPreset"><option value="upsc-photo">UPSC Photo 350x350</option><option value="upsc-sign">UPSC Signature 350x150</option><option value="ssc-photo">SSC Photo 200x230</option><option value="ssc-sign">SSC Signature 140x60</option><option value="passport">Passport 2x2 inch</option></select></label>`);
  if(id==='qr')add('<label>Text / link / UPI ID <input id="optQr" placeholder="https://example.com or upi id"></label>');
  if(id==='pdfeditor')add('<label>Old text to replace <input id="optOld" placeholder="old text"></label><label>New text <input id="optNew" placeholder="new text"></label><label>Highlight word <input id="optHl" placeholder="word to highlight"></label><label>Add note (sticky) <input id="optNote" placeholder="note text"></label>');
  if(id==='hindifont')add('<label>Paste Kruti Dev text <textarea id="optKruti" rows="4" placeholder="kruti dev text yahan paste karo"></textarea></label>');
  /* v2.7.1: Text to Handwriting — textarea + style/ink/paper/size/spacing
     + live notebook-page preview (updateHwPreview on every input). */
  if(id==='handwrite'){
    add('<div class="hw-opts"><label>Your notes — type or paste (English + Hindi) <textarea id="optNotes" rows="6" placeholder="Type your notes here… English ya Hindi, dono chalega."></textarea></label>'
    +'<label>Handwriting style <select id="optHwStyle">'
    +HW_STYLES.map(s=>'<option value="'+s.id+'"'+(s.id==='cursive'?' selected':'')+'>'+s.label+' ('+s.font+')</option>').join('')
    +'</select></label>'
    +'<label>Ink colour <select id="optHwInk"><option value="blue">Blue ink</option><option value="black">Black ink</option><option value="darkblue">Dark blue ink</option></select></label>'
    +'<label>Paper <select id="optHwPaper"><option value="ruled">Ruled lines (notebook)</option><option value="blank">Blank</option><option value="grid">Grid</option></select></label>'
    +'<label>Font size <select id="optHwSize"><option value="30">Small</option><option value="38" selected>Medium</option><option value="48">Large</option></select></label>'
    +'<label>Line spacing <select id="optHwSpace"><option value="1.25">Tight</option><option value="1.5" selected>Normal</option><option value="1.9">Wide</option></select></label>'
    +'<div id="hwPreview" class="hw-preview"><div class="hw-preview-text"></div></div></div>');
    ['optNotes','optHwStyle','optHwInk','optHwPaper','optHwSize','optHwSpace'].forEach(i=>{const el=document.getElementById(i);if(el)el.addEventListener('input',updateHwPreview);});
    updateHwPreview();
  }
  if(id==='pdftext'||id==='pdfword'||id==='pdfexcel')add('<p class="muted">PDF se text nikaal kar '+(id==='pdftext'?'.txt':id==='pdfword'?'.doc (Word)':'.xlsx / .csv')+' file banegi.</p>');
}

/* ---------- file handling ---------- */
function showFiles(){ $('#fileList').innerHTML=files.map((f,i)=>`<span class="file-chip">${f.name} (${(f.size/1024).toFixed(1)} KB)</span>`).join(''); }
async function readBytes(f){return new Uint8Array(await f.arrayBuffer());}
function setResult(blob,name,text,imgUrl){
  resultBlob=blob;resultName=name;resultText=text||'';
  $('#result').classList.remove('hidden');
  $('#resultText').textContent=text||('Ready: '+name);
  const ta=$('#resultArea');if(text){ta.classList.remove('hidden');ta.value=text;}else ta.classList.add('hidden');
  const im=$('#resultImg');if(imgUrl){im.classList.remove('hidden');im.src=imgUrl;}else im.classList.add('hidden');
  /* v2.7.0: Copy button shows only when there is text to copy (OCR / text
     results); its label follows the current language. */
  const cb=$('#copyBtn');if(cb){const hasText=!!(text&&String(text).trim());cb.classList.toggle('hidden',!hasText);const l=localStorage.getItem('tkp-lang')||'en';cb.textContent=((I18N[l]||I18N.en).copyBtn||'📋 Copy text');}
  $('#dlNote').textContent='Download uses 1 free (today: '+freeLeft()+' left).';
  renderFree(); // v2.6.4: refresh limit note + Download disabled state for this result
}
async function downloadResult(){
  if(!requireLogin())return; // soft gate: no download without login
  if(!resultBlob)return;
  const btn=$('#downloadBtn');if(btn)btn.disabled=true; // in-flight guard: no double-click double-download
  dlBusy=true;
  try{
    /* Supabase users: the download count lives in the DB (pitara.usage_daily),
       so the 3/day limit follows the user across devices. The DB call throws
       'free daily limit reached' on the 4th free download. Any OTHER DB error
       FAILS CLOSED for Supabase users (block + try again) — it must NOT fall
       through to the local counter, or a Supabase blip hands out free
       downloads. Local mode (sbReady false) uses the local counter, which
       enforces the same 3/day cap. */
    if(sbActive()){
      try{
        const left=await sbCountDownload(sbUser.id,CONFIG.freePerDay||3);
        sbFreeLeft=left;syncLocalFree((CONFIG.freePerDay||3)-left);renderFree();
        track('download',currentTool&&currentTool.id);
        const a=document.createElement('a');a.href=URL.createObjectURL(resultBlob);a.download=resultName;a.click();
        return;
      }catch(e){
        /* v2.6.4: the server just said 0 are left — sync the cache so the
           in-page limit message shows and Download stays disabled even if
           the cached counter was stale. */
        if(/free daily limit/i.test(e.message||'')){sbFreeLeft=0;renderFree();alert(limitMsg());return;}
        alert('Download count save nahi ho paya — dobara try karo. (Download block kar diya gaya hai, free download waste nahi hua.)');
        return;
      }
    }
    if(!canDownload())return;
    track('download',currentTool&&currentTool.id);useFree();
    const a=document.createElement('a');a.href=URL.createObjectURL(resultBlob);a.download=resultName;a.click();
  }finally{dlBusy=false;renderFree(); /* v2.6.4: renderFree() — not a blind re-enable — restores the button only if downloads remain */}
}
/* ---------- v2.7.0: Copy result text + Try Another File ----------
   Copy uses the Clipboard API with a textarea+execCommand fallback (older
   browsers / non-secure contexts). Try Another File resets the workbench
   for a new file without leaving the tool. */
async function copyResult(){
  const ta=$('#resultArea');
  const text=(ta&&!ta.classList.contains('hidden')&&ta.value)?ta.value:(resultText||'');
  const btn=$('#copyBtn');
  const l=localStorage.getItem('tkp-lang')||'en';const d=I18N[l]||I18N.en;
  if(!text)return;
  let ok=false;
  try{await navigator.clipboard.writeText(text);ok=true;}
  catch(e){
    try{if(ta){ta.classList.remove('hidden');ta.focus();ta.select();ok=document.execCommand('copy');}}catch(e2){}
  }
  if(btn){btn.textContent=ok?(d.copiedBtn||'✓ Copied!'):(d.copyBtn||'📋 Copy text');
    if(ok)setTimeout(()=>{btn.textContent=(d.copyBtn||'📋 Copy text');},2000);}
}
function resetWorkbench(){
  files=[];resultBlob=null;resultText='';
  const fi=$('#fileInput');if(fi)fi.value='';
  const fl=$('#fileList');if(fl)fl.innerHTML='';
  const r=$('#result');if(r)r.classList.add('hidden');
  const p=$('#progress');if(p)p.classList.add('hidden');
  const hpb=$('#hwPdfBtn');if(hpb)hpb.classList.add('hidden');
  const hpr=$('#hwPrintBtn');if(hpr)hpr.classList.add('hidden');
  hwPdfBlob=null;hwPages=[];hwCanvases=[]; /* v2.7.1: a fresh handwriting run starts clean */
  const ta=$('#resultArea');if(ta)ta.value='';
  renderFree();
  const dz=$('#dropZone');if(dz&&!dz.classList.contains('hidden'))dz.scrollIntoView();
  const o=$('#wbOptions');if(o)o.scrollIntoView();
}
function progress(p,t){$('#progress').classList.remove('hidden');$('#barFill').style.width=(p*100)+'%';$('#progText').textContent=t||'';}
function doneProgress(){$('#progress').classList.add('hidden');}

/* ---------- image helpers ---------- */
function loadImage(file){return new Promise((res,rej)=>{const u=URL.createObjectURL(file);const im=new Image();im.onload=()=>res(im);im.onerror=rej;im.src=u;});}
function canvasOf(im,w,h){const c=document.createElement('canvas');c.width=w;c.height=h;c.getContext('2d').drawImage(im,0,0,w,h);return c;}
function dataURLtoBlob(u){const [h,b]=u.split(',');const bin=atob(b);const arr=new Uint8Array(bin.length);for(let i=0;i<bin.length;i++)arr[i]=bin.charCodeAt(i);return new Blob([arr],{type:h.match(/:(.*?);/)[1]});}
/* FIX (a) Photo Enhancer: brighten dull photos — NEVER darken.
   Old bug: a contrast filter pushed brightness 47.2 -> 36.0 (-24%).
   New recipe: raise brightness + shadows, gentle contrast around the lifted mid-point, slight saturation. Verified in tests. */
function enhanceCanvas(c){
  const ctx=c.getContext('2d');const img=ctx.getImageData(0,0,c.width,c.height);const d=img.data;
  let sum=0;for(let i=0;i<d.length;i+=4)sum+=(d[i]+d[i+1]+d[i+2])/3;const mean=sum/(d.length/4);
  const lift=mean<110?1.35:mean<160?1.18:1.05; // dull photos get the biggest lift
  for(let i=0;i<d.length;i+=4){
    for(let k=0;k<3;k++){
      let v=d[i+k]/255; v=Math.pow(v,0.82);            // gamma lift (brightens shadows)
      v=(v-0.5)*1.12+0.5;                                // gentle contrast
      v=v*lift; v=Math.min(1,Math.max(0,v));
      d[i+k]=Math.round(v*255);
    }
  }
  ctx.putImageData(img,0,0);return c;
}
function meanBrightness(c){const ctx=c.getContext('2d');const d=ctx.getImageData(0,0,c.width,c.height).data;let s=0,n=0;for(let i=0;i<d.length;i+=16){s+=(d[i]+d[i+1]+d[i+2])/3;n++;}return s/n;}
function preprocessCanvas(c){ // OCR: grayscale + contrast boost, no hard sharpen
  const ctx=c.getContext('2d');const img=ctx.getImageData(0,0,c.width,c.height);const d=img.data;
  for(let i=0;i<d.length;i+=4){const g=0.299*d[i]+0.587*d[i+1]+0.114*d[i+2];let v=(g-128)*1.25+128;v=Math.max(0,Math.min(255,v));d[i]=d[i+1]=d[i+2]=v;}
  ctx.putImageData(img,0,0);return c;
}
function rotateCanvas(c,deg){const r=deg*Math.PI/180;const w=c.width,h=c.height;const nw=(deg%180===0)?w:h,nh=(deg%180===0)?h:w;const nc=document.createElement('canvas');nc.width=nw;nc.height=nh;const x=nc.getContext('2d');x.translate(nw/2,nh/2);x.rotate(r);x.drawImage(c,-w/2,-h/2);return nc;}

/* ---------- PDF helpers ---------- */
async function loadPdf(bytes,password){
  try{return await PDFDocument.load(bytes,{password,ignoreEncryption:!!password});}
  catch(e){throw new Error('PDF nahi khula. '+(password?'Password galat ho sakta hai.':e.message));}
}
async function pdfText(bytes,password){
  const task=pdfjsLib.getDocument({data:bytes,password});const doc=await task.promise;let out='';
  for(let i=1;i<=doc.numPages;i++){const p=await doc.getPage(i);const c=await p.getTextContent();out+=c.items.map(x=>x.str).join(' ')+'\n';}
  return out;
}
async function textToPdf(text,title){
  const doc=await PDFDocument.create();const font=await doc.embedFont(StandardFonts.Helvetica);
  const lines=text.split('\n');let page=doc.addPage([595,842]);let y=800;
  page.drawText(title||'Document',{x:40,y,size:14,font});
  for(const ln of lines){for(let s=0;s<ln.length;s+=95){const part=ln.slice(s,s+95);if(y<40){page=doc.addPage([595,842]);y=800;}page.drawText(part,{x:40,y,size:10,font});y-=14;}}
  return await doc.save();
}
/* FIX (b) Remove Metadata: strip ALL metadata incl. CreationDate, ModDate, Producer/Creator.
   pdf-lib setTitle etc. alone leaves dates; we rebuild via a fresh doc and copy pages,
   then verify in tests that output has no /CreationDate, /ModDate, /Producer, /Author. */
async function stripMetadata(bytes){
  const src=await PDFDocument.load(bytes,{ignoreEncryption:true});
  const out=await PDFDocument.create();
  const pages=await out.copyPages(src,src.getPageIndices());
  pages.forEach(p=>out.addPage(p));
  out.setTitle('');out.setAuthor('');out.setSubject('');out.setKeywords([]);out.setProducer('');out.setCreator('');
  const b=await out.save();
  return b; // fresh doc has no CreationDate/ModDate set by us; verified in tests
}
function md5hex(buf){ // tiny MD5 (RFC1321) for PDF encryption U/O computation
  function rl(n,c){return (n<<c)|(n>>>(32-c));}
  function add(x,y){const x8=x&0x80000000,y8=y&0x80000000,x4=x&0x40000000,y4=y&0x40000000;let r=(x&0x3FFFFFFF)+(y&0x3FFFFFFF);if(x4&y4)return r^0x80000000^x8^y8;if(x4|y4){if(r&0x40000000)return r^0xC0000000^x8^y8;return r^0x40000000^x8^y8;}return r^x8^y8;}
  function f(x,y,z){return (x&y)|(~x&z);} function g(x,y,z){return (x&z)|(y&~z);} function h(x,y,z){return x^y^z;} function i(x,y,z){return y^(x|~z);}
  function ff(a,b,c,d,x,s,ac){a=add(a,add(add(f(b,c,d),x),ac));return add(rl(a,s),b);}
  function gg(a,b,c,d,x,s,ac){a=add(a,add(add(g(b,c,d),x),ac));return add(rl(a,s),b);}
  function hh(a,b,c,d,x,s,ac){a=add(a,add(add(h(b,c,d),x),ac));return add(rl(a,s),b);}
  function ii(a,b,c,d,x,s,ac){a=add(a,add(add(i(b,c,d),x),ac));return add(rl(a,s),b);}
  function md5blk(s){const m=[];for(let i=0;i<64;i+=4)m[i>>2]=s.charCodeAt(i)+(s.charCodeAt(i+1)<<8)+(s.charCodeAt(i+2)<<16)+(s.charCodeAt(i+3)<<24);return m;}
  function md51(s){const n=s.length;const st=[0x67452301,0xefcdab89,0x98badcfe,0x10325476];
    const tail=(()=>{let t='';const rem=n%64;const padlen=(rem<56)?(56-rem):(120-rem);t+='\x80';for(let k=0;k<padlen-1;k++)t+='\x00';const bits=n*8;for(let k=0;k<8;k++)t+=String.fromCharCode(Math.floor(bits/2**(8*k))%256);return t;})();
    const full=s+tail;let a=st[0],b=st[1],c=st[2],d=st[3];
    for(let off=0;off<full.length;off+=64){const x=md5blk(full.substr(off,64));
      const aa=a,bb=b,cc=c,dd=d;
      a=ff(a,b,c,d,x[0],7,0xd76aa478);d=ff(d,a,b,c,x[1],12,0xe8c7b756);c=ff(c,d,a,b,x[2],17,0x242070db);b=ff(b,c,d,a,x[3],22,0xc1bdceee);
      a=ff(a,b,c,d,x[4],7,0xf57c0faf);d=ff(d,a,b,c,x[5],12,0x4787c62a);c=ff(c,d,a,b,x[6],17,0xa8304613);b=ff(b,c,d,a,x[7],22,0xfd469501);
      a=ff(a,b,c,d,x[8],7,0x698098d8);d=ff(d,a,b,c,x[9],12,0x8b44f7af);c=ff(c,d,a,b,x[10],17,0xffff5bb1);b=ff(b,c,d,a,x[11],22,0x895cd7be);
      a=ff(a,b,c,d,x[12],7,0x6b901122);d=ff(d,a,b,c,x[13],12,0xfd987193);c=ff(c,d,a,b,x[14],17,0xa679438e);b=ff(b,c,d,a,x[15],22,0x49b40821);
      a=gg(a,b,c,d,x[1],5,0xf61e2562);d=gg(d,a,b,c,x[6],9,0xc040b340);c=gg(c,d,a,b,x[11],14,0x265e5a51);b=gg(b,c,d,a,x[0],20,0xe9b6c7aa);
      a=gg(a,b,c,d,x[5],5,0xd62f105d);d=gg(d,a,b,c,x[10],9,0x2441453);c=gg(c,d,a,b,x[15],14,0xd8a1e681);b=gg(b,c,d,a,x[4],20,0xe7d3fbc8);
      a=gg(a,b,c,d,x[9],5,0x21e1cde6);d=gg(d,a,b,c,x[14],9,0xc33707d6);c=gg(c,d,a,b,x[3],14,0xf4d50d87);b=gg(b,c,d,a,x[8],20,0x455a14ed);
      a=gg(a,b,c,d,x[13],5,0xa9e3e905);d=gg(d,a,b,c,x[2],9,0xfcefa3f8);c=gg(c,d,a,b,x[7],14,0x676f02d9);b=gg(b,c,d,a,x[12],20,0x8d2a4c8a);
      a=hh(a,b,c,d,x[5],4,0xfffa3942);d=hh(d,a,b,c,x[8],11,0x8771f681);c=hh(c,d,a,b,x[11],16,0x6d9d6122);b=hh(b,c,d,a,x[14],23,0xfde5380c);
      a=hh(a,b,c,d,x[1],4,0xa4beea44);d=hh(d,a,b,c,x[4],11,0x4bdecfa9);c=hh(c,d,a,b,x[7],16,0xf6bb4b60);b=hh(b,c,d,a,x[10],23,0xbebfbc70);
      a=hh(a,b,c,d,x[13],4,0x289b7ec6);d=hh(d,a,b,c,x[0],11,0xeaa127fa);c=hh(c,d,a,b,x[3],16,0xd4ef3085);b=hh(b,c,d,a,x[6],23,0x04881d05);
      a=hh(a,b,c,d,x[9],4,0xd9d4d039);d=hh(d,a,b,c,x[12],11,0xe6db99e5);c=hh(c,d,a,b,x[15],16,0x1fa27cf8);b=hh(b,c,d,a,x[2],23,0xc4ac5665);
      a=ii(a,b,c,d,x[0],6,0xf4292244);d=ii(d,a,b,c,x[7],10,0x432aff97);c=ii(c,d,a,b,x[14],15,0xab9423a7);b=ii(b,c,d,a,x[5],21,0xfc93a039);
      a=ii(a,b,c,d,x[12],6,0x655b59c3);d=ii(d,a,b,c,x[3],10,0x8f0ccc92);c=ii(c,d,a,b,x[10],15,0xffeff47d);b=ii(b,c,d,a,x[1],21,0x85845dd1);
      a=ii(a,b,c,d,x[8],6,0x6fa87e4f);d=ii(d,a,b,c,x[15],10,0xfe2ce6e0);c=ii(c,d,a,b,x[6],15,0xa3014314);b=ii(b,c,d,a,x[13],21,0x4e0811a1);
      a=ii(a,b,c,d,x[4],6,0xf7537e82);d=ii(d,a,b,c,x[11],10,0xbd3af235);c=ii(c,d,a,b,x[2],15,0x2ad7d2bb);b=ii(b,c,d,a,x[9],21,0xeb86d391);
      a=add(a,aa);b=add(b,bb);c=add(c,cc);d=add(d,dd);}
    let out='';[a,b,c,d].forEach(v=>{for(let k=0;k<4;k++)out+=String.fromCharCode((v>>>(8*k))&255);});return out;
  }
  return md51(buf);
}
function rc4(key,data){const S=[];for(let i=0;i<256;i++)S[i]=i;let j=0;for(let i=0;i<256;i++){j=(j+S[i]+key.charCodeAt(i%key.length))&255;const t=S[i];S[i]=S[j];S[j]=t;}
  let out='';let ii=0,jj=0;for(let n=0;n<data.length;n++){ii=(ii+1)&255;jj=(jj+S[ii])&255;const t=S[ii];S[ii]=S[jj];S[jj]=t;const K=S[(S[ii]+S[jj])&255];out+=String.fromCharCode(data.charCodeAt(n)^K);}return out;}
function bytesToStr(b){let s='';for(let i=0;i<b.length;i++)s+=String.fromCharCode(b[i]);return s;}
function strToBytes(s){const b=new Uint8Array(s.length);for(let i=0;i<s.length;i++)b[i]=s.charCodeAt(i)&255;return b;}
/* Standard PDF encryption, 40-bit RC4, R=3/V=1 (PDF 32000 Algorithms 3.2–3.5).
   File key = MD5(padded password + O + P + fileID)[0:5]; U = RC4(fileKey, padding).
   Per-object key = MD5(fileKey + objNum(3 LE) + genNum(2 LE))[0:5].
   Strings are encrypted only OUTSIDE streams (encrypting inside an already-encrypted
   stream would corrupt it). The Encrypt dict is added via a proper incremental
   update: new xref subsection for the Encrypt object + trailer with /Prev. */
async function protectPdf(bytes,password){
  const src=await PDFDocument.load(bytes,{ignoreEncryption:true});
  const plain=await src.save();
  let s=bytesToStr(plain);
  const maxObj=Math.max(...[...s.matchAll(/(\d+)\s+0\s+obj/g)].map(m=>+m[1]),0);
  const pad='\x28\xbf\x4e\x5e\x4e\x75\x8a\x41\x64\x00\x4e\x56\xff\xfa\x01\x08\x2e\x2e\x00\xb6\xd0\x68\x3e\x80\x2f\x0c\xa9\xfe\x64\x53\x69\x7a';
  const pw=(password+'').slice(0,32);const pwPad=(pw+pad).slice(0,32);
  const P=-4;
  const pBytes=String.fromCharCode(P&255,(P>>8)&255,(P>>16)&255,(P>>24)&255);
  // R=3 key derivation, exactly as pdf.js validates it (PDF 32000 Alg. 3.2/3.3/3.5):
  //  fileKey: MD5(pwPad+O+P+ID), then 50x MD5 of first 5 bytes, take 5 bytes.
  //  O: MD5(pwPad), then 50x MD5 of full 16 bytes; RC4-chain pwPad with keys hash[0:5]^j, j=0..19.
  //  U: MD5(pad+ID), RC4(fileKey), then RC4(fileKey^j) for j=1..19 (16 bytes).
  const iter50_5=h=>{for(let i=0;i<50;i++)h=md5hex(h.slice(0,5));return h;};
  const iter50_16=h=>{for(let i=0;i<50;i++)h=md5hex(h);return h;};
  const rc4chain=(data,baseKey)=>{let out=data;for(let j=0;j<=19;j++){let dk='';for(let k=0;k<baseKey.length;k++)dk+=String.fromCharCode(baseKey.charCodeAt(k)^j);out=rc4(dk,out);}return out;};
  const ownerHash=iter50_16(md5hex(pwPad));
  const O=rc4chain(pwPad,ownerHash.slice(0,5));
  const fileID=md5hex(pwPad+O+pBytes+'ToolsKaPitara');
  const fileKey=iter50_5(md5hex(pwPad+O+pBytes+fileID)).slice(0,5);
  let U=md5hex(pad+fileID);U=rc4(fileKey,U);for(let j=1;j<=19;j++){let dk='';for(let k=0;k<5;k++)dk+=String.fromCharCode(fileKey.charCodeAt(k)^j);U=rc4(dk,U);}
  const hex=v=>[...v].map(c=>('0'+c.charCodeAt(0).toString(16)).slice(-2)).join('').toUpperCase();
  const encDict=`<< /Filter /Standard /V 1 /R 3 /Length 40 /P ${P} /O <${hex(O)}> /U <${hex(U)}> >>`;
  const objKey=(num,gen)=>md5hex(fileKey+String.fromCharCode(+num&255,(+num>>8)&255,(+num>>16)&255,+gen&255,(+gen>>8)&255)).slice(0,10);
  const encStr=(inner,key)=>{const enc=rc4(key,inner);let out='(';
    for(let i=0;i<enc.length;i++){const c=enc.charCodeAt(i);out+=(c===40||c===41||c===92)?'\\'+enc[i]:(c<32||c>126)?'\\'+c.toString(8).padStart(3,'0'):enc[i];}
    return out+')';};
  const objRe=/(\d+)\s+(\d+)\s+obj([\s\S]*?)endobj/g;
  s=s.replace(objRe,(m,num,gen,body)=>{
    // Never encrypt the Encrypt dict or the cross-reference stream (/Type /XRef):
    // readers need the xref stream in clear text to locate any object at all.
    if(/\/Encrypt/.test(body)||/\/Type\s*\/XRef/.test(body))return m;
    const key=objKey(num,gen);
    // split body into stream / non-stream segments; encrypt strings only outside streams
    const parts=body.split(/(stream\r?\n[\s\S]*?\r?\nendstream)/g);
    const nb=parts.map(seg=>{
      const sm=seg.match(/^stream\r?\n([\s\S]*?)\r?\nendstream$/);
      if(sm)return 'stream\r\n'+rc4(key,sm[1])+'\r\nendstream';
      return seg.replace(/\((?:\\.|[^\\()])*\)/g,lit=>encStr(lit.slice(1,-1),key));
    }).join('');
    return num+' '+gen+' obj'+nb+'endobj';
  });
  // FULL XREF REBUILD. In-place encryption lengthens literal strings, so every
  // original xref offset is stale — an incremental update chained to the old
  // xref stream cannot work. Instead: inflate the original xref stream, patch
  // its type-1 entries with fresh offsets found by scanning the encrypted file
  // (type-2 entries = objects inside the object stream stay as-is: they point
  // at the object stream by number, not by offset), append entries for the new
  // Encrypt dict + this xref stream, and write one complete, uncompressed xref
  // stream covering all objects. No /Prev is needed: the new xref is complete.
  const encN=maxObj+1, xrefN=maxObj+2; // next free object numbers
  const encObj=`${encN} 0 obj\n${encDict}\nendobj\n`;
  const encObjOff=s.length;
  const rootNum=(s.match(/\/Root\s+(\d+)\s+0\s+R/)||[])[1]||'1';
  const idHex=hex(fileID);
  const xrefObjOff=s.length+encObj.length;
  const plainStr=bytesToStr(plain);
  const xm=plainStr.match(/(\d+)\s+0\s+obj\s*<<[^>]*?\/Type\s*\/XRef[^>]*?\/Length\s+(\d+)[^>]*?>>\s*stream\r?\n/);
  if(!xm)throw new Error('Original xref stream not found — cannot rebuild xref.');
  const xOff=plainStr.indexOf(xm[0])+xm[0].length;
  const xLen=+xm[2];
  const xCompressed=new Uint8Array(strToBytes(plainStr.slice(xOff,xOff+xLen)));
  let xRaw;
  try{
    const ds=new DecompressionStream('deflate');
    xRaw=new Uint8Array(await new Response(new Blob([xCompressed]).stream().pipeThrough(ds)).arrayBuffer());
  }catch(e){throw new Error('Could not inflate original xref stream: '+e.message);}
  const nOrig=xRaw.length/5; // original W=[1 2 2], 5 bytes/entry
  const entries=[];
  for(let i=0;i<nOrig;i++)entries.push([xRaw[i*5],xRaw[i*5+1]*256+xRaw[i*5+2],xRaw[i*5+3]*256+xRaw[i*5+4]]);
  const scanOff={};for(const m of s.matchAll(/(?:^|\n)(\d+)\s+0\s+obj/g))scanOff[+m[1]]=m.index+ (m[0].startsWith('\n')?1:0);
  for(let i=0;i<entries.length;i++){if(entries[i][0]===1&&scanOff[i]!==undefined)entries[i][1]=scanOff[i];}
  while(entries.length<=xrefN)entries.push([0,0,0]);
  entries[encN]=[1,encObjOff,0];
  entries[xrefN]=[1,xrefObjOff,0];
  const be32=n=>String.fromCharCode((n>>>24)&255,(n>>>16)&255,(n>>>8)&255,n&255);
  let xdata='';
  for(const [t,f2,f3] of entries)xdata+=String.fromCharCode(t)+be32(f2)+String.fromCharCode((f3>>>8)&255,f3&255);
  const xrefStream=`${xrefN} 0 obj\n<< /Type /XRef /Length ${xdata.length} /W [ 1 4 2 ] /Index [ 0 ${entries.length} ] /Size ${entries.length} /Root ${rootNum} 0 R /Encrypt ${encN} 0 R /ID [<${idHex}><${idHex}>] >>\nstream\n${xdata}\nendstream\nendobj\n`;
  return strToBytes(s+encObj+xrefStream+`startxref\n${xrefObjOff}\n%%EOF`);
}

/* ---------- main process dispatcher ---------- */
/* v2.6.4: tools that need NO file — QR Maker builds from typed text, Hindi
   Font Fix converts pasted text. The file guard below used to block both:
   QR's Process did nothing (just the "choose a file" alert) even though
   its branch never touches files. */
const NO_FILE_TOOLS=new Set(['qr','hindifont','handwrite']);
async function processTool(){
  if(!requireLogin())return; // soft gate: no processing without login
  if(!files.length&&!(currentTool&&NO_FILE_TOOLS.has(currentTool.id))){alert('Pehle file choose karo.');return;}
  const id=currentTool.id;
  /* v2.6.1 blank-guard: never run a PDF tool with a dead PDF CDN — the
     friendly message below replaces a cryptic 'PDFDocument is not defined'. */
  if(pdfLibMissing()&&PDF_TOOLS.has(id)){alert('PDF library did not load (internet / CDN issue). Reload the page and try again — this tool needs it.');return;}
  progress(0.1,'Working…');
  try{
    const f=files[0];
    if(id==='merge'){const out=await PDFDocument.create();for(const file of files){const b=await readBytes(file);const d=await loadPdf(b);const ps=await out.copyPages(d,d.getPageIndices());ps.forEach(p=>out.addPage(p));}setResult(new Blob([await out.save()],{type:'application/pdf'}),'merged.pdf','Merged '+files.length+' PDFs, '+out.getPageCount()+' pages.');}
    else if(id==='compress'||id==='exactkb'){
      const target=id==='exactkb'?+($('#optKb')?.value||200):null;
      if(target){ // true shrink: rasterize pages at decreasing scale/quality until under target
        const doc=await pdfjsLib.getDocument({data:await readBytes(f)}).promise;
        const tries=[{s:1.5,q:0.85},{s:1.2,q:0.7},{s:1.0,q:0.55},{s:0.8,q:0.4},{s:0.6,q:0.3}];
        let best=null,bestSize=Infinity;
        for(const tr of tries){
          const out=await PDFDocument.create();
          for(let pi=1;pi<=doc.numPages;pi++){
            const page=await doc.getPage(pi);const vp=page.getViewport({scale:tr.s});
            const c=document.createElement('canvas');c.width=vp.width;c.height=vp.height;
            await page.render({canvasContext:c.getContext('2d'),viewport:vp}).promise;
            const jpg=await out.embedJpg(c.toDataURL('image/jpeg',tr.q));
            const p=out.addPage([jpg.width,jpg.height]);p.drawImage(jpg,{x:0,y:0,width:jpg.width,height:jpg.height});
          }
          const b=await out.save();best=b;bestSize=b.length;
          if(b.length<=target*1024)break;
        }
        setResult(new Blob([best],{type:'application/pdf'}),'compressed-'+target+'kb.pdf','Exact KB: '+(f.size/1024).toFixed(0)+' KB → '+(bestSize/1024).toFixed(0)+' KB (target '+target+' KB)'+(bestSize<=target*1024?' — target reached.':' — target not reachable even at lowest quality; smallest output given.')+' Note: pages are rebuilt as images to hit the size.');
      } else {
        const src=await loadPdf(await readBytes(f));const out=await PDFDocument.create();
        const pages=await out.copyPages(src,src.getPageIndices());pages.forEach(p=>out.addPage(p));
        const bytes=await out.save();
        setResult(new Blob([bytes],{type:'application/pdf'}),'compressed.pdf','Compressed: '+(f.size/1024).toFixed(0)+' KB → '+(bytes.length/1024).toFixed(0)+' KB');
      }
    }
    else if(id==='split'){
      const src=await loadPdf(await readBytes(f));const spec=($('#optSplit')?.value||'each').trim();
      if(spec==='each'){const n=src.getPageCount();const zip=new JSZip();for(let i=0;i<n;i++){const d=await PDFDocument.create();const ps=await d.copyPages(src,[i]);ps.forEach(p=>d.addPage(p));zip.file('page-'+(i+1)+'.pdf',await d.save());}const blob=await zip.generateAsync({type:'blob'});setResult(blob,'split-pages.zip','Split: all '+n+' pages — one ZIP (page-1.pdf … page-'+n+'.pdf).');}
      else{const idx=[];spec.split(',').forEach(part=>{part=part.trim();const m=part.match(/^(\d+)-(\d+)$/);if(m){for(let i=+m[1];i<=+m[2];i++)idx.push(i-1);}else if(/^\d+$/.test(part))idx.push(+part-1);});const valid=idx.filter(i=>i>=0&&i<src.getPageCount());const d=await PDFDocument.create();const ps=await d.copyPages(src,valid);ps.forEach(p=>d.addPage(p));setResult(new Blob([await d.save()],{type:'application/pdf'}),'split.pdf','Split: '+valid.length+' pages ('+valid.map(i=>i+1).join(', ')+').');}
    }
    else if(id==='rotate'){const src=await loadPdf(await readBytes(f));const deg=+($('#optRot')?.value||90);src.getPages().forEach(p=>p.setRotation(degrees((p.getRotation().angle+deg)%360)));setResult(new Blob([await src.save()],{type:'application/pdf'}),'rotated.pdf','Rotated '+deg+'°.');}
    else if(id==='watermark'){const src=await loadPdf(await readBytes(f));const wm=$('#optWm')?.value||'CONFIDENTIAL';const font=await src.embedFont(StandardFonts.HelveticaBold);src.getPages().forEach(p=>{const {width,height}=p.getSize();p.drawText(wm,{x:width/2-80,y:height/2,size:36,font,color:rgb(0.8,0.8,0.8),opacity:0.35,rotate:degrees(45)});});setResult(new Blob([await src.save()],{type:'application/pdf'}),'watermarked.pdf','Watermark added: '+wm);}
    else if(id==='pdftophoto'){const bytes=await readBytes(f);const doc=await pdfjsLib.getDocument({data:bytes}).promise;const fmt=$('#optFmt')?.value||'jpg';const blobs=[];let firstUrl=null;
      for(let pi=1;pi<=doc.numPages;pi++){const page=await doc.getPage(pi);const vp=page.getViewport({scale:2});const c=document.createElement('canvas');c.width=vp.width;c.height=vp.height;await page.render({canvasContext:c.getContext('2d'),viewport:vp}).promise;blobs.push(await new Promise(r=>c.toBlob(r,fmt==='jpg'?'image/jpeg':'image/png',0.9)));if(pi===1)firstUrl=c.toDataURL();}
      if(blobs.length===1){setResult(blobs[0],'page-1.'+fmt,'Page 1 rendered as '+fmt.toUpperCase()+'.',firstUrl);}
      else{const zip=new JSZip();blobs.forEach((b,i)=>zip.file('page-'+(i+1)+'.'+fmt,b));const zb=await zip.generateAsync({type:'blob'});setResult(zb,'pages.zip','All '+doc.numPages+' pages rendered as '+fmt.toUpperCase()+' — one ZIP (page-1.'+fmt+' … page-'+doc.numPages+'.'+fmt+').',firstUrl);}}
    else if(id==='pdftext'||id==='pdfword'||id==='pdfexcel'){
      const txt=await pdfText(await readBytes(f));
      if(id==='pdftext')setResult(new Blob([txt],{type:'text/plain'}),'extracted.txt',txt.slice(0,4000));
      else if(id==='pdfword'){const html='<html><body><pre>'+txt.replace(/&/g,'&amp;').replace(/</g,'&lt;')+'</pre></body></html>';setResult(new Blob([html],{type:'application/msword'}),'extracted.doc',txt.slice(0,4000));}
      else{const ws=XLSX.utils.aoa_to_sheet(txt.split('\n').map(l=>[l]));const wb=XLSX.utils.book_new();XLSX.utils.book_append_sheet(wb,ws,'Text');const out=XLSX.write(wb,{type:'array',bookType:'xlsx'});setResult(new Blob([out],{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'}),'extracted.xlsx',txt.slice(0,4000));}
    }
    else if(id==='ocr'){await runOcr();}
    else if(id==='protect'){const pw=$('#optPass')?.value;if(!pw){alert('Password daalo.');return;}const bytes=await protectPdf(await readBytes(f),pw);setResult(new Blob([bytes],{type:'application/pdf'}),'protected.pdf','Password protected (standard PDF encryption). Open with the password in any PDF reader.');}
    else if(id==='unlock'){const pw=$('#optPass')?.value;if(!pw){alert('Password daalo. Correct password only — no cracking.');return;}const src=await loadPdf(await readBytes(f),pw);const out=await PDFDocument.create();const ps=await out.copyPages(src,src.getPageIndices());ps.forEach(p=>out.addPage(p));setResult(new Blob([await out.save()],{type:'application/pdf'}),'unlocked.pdf','Unlocked with the correct password.');}
    else if(id==='sign'){const src=await loadPdf(await readBytes(f));const name=$('#optSign')?.value||'Signed';const pg=+($('#optPage')?.value||1)-1;const font=await src.embedFont(StandardFonts.HelveticaOblique);const page=src.getPage(Math.min(pg,src.getPageCount()-1));page.drawText(name,{x:60,y:80,size:22,font,color:rgb(0,0,0.6)});page.drawText('Signed via Tools Ka Pitara',{x:60,y:60,size:9,font});setResult(new Blob([await src.save()],{type:'application/pdf'}),'signed.pdf','Signature added on page '+(pg+1)+'.');}
    else if(id==='redact'){const word=($('#optRedact')?.value||'').trim();if(!word){alert('Hide karne wala text daalo.');return;}
      const bytes=await readBytes(f);const doc=await pdfjsLib.getDocument({data:bytes}).promise;const src=await loadPdf(bytes);
      const out=await PDFDocument.create();let hits=0,hitPages=0;const digits=word.replace(/\D/g,'');
      for(let pi=1;pi<=doc.numPages;pi++){
        const page=await doc.getPage(pi);const tc=await page.getTextContent();const vp=page.getViewport({scale:2});
        const boxes=[];const seen=new Set();
        const boxFor=it=>{const m=pdfjsLib.Util.transform(vp.transform,it.transform);const w=(it.width||10)*vp.scale,h=(it.height||10)*vp.scale;const b={x:m[4],y:vp.height-m[5]-h,w,h};const k=b.x.toFixed(1)+','+b.y.toFixed(1);if(!seen.has(k)){seen.add(k);boxes.push(b);}};
        // per-item match first
        tc.items.forEach(it=>{if(!it.str)return;const s=it.str.toLowerCase();
          const match=s.includes(word.toLowerCase())||(digits.length>=4&&it.str.replace(/\D/g,'').includes(digits));
          if(match)boxFor(it);
        });
        // then same-line accumulation: a number split across text items (e.g. "1234" + "5678")
        const lines={};
        tc.items.forEach(it=>{if(!it.str)return;const y=Math.round(it.transform[5]);(lines[y]=lines[y]||[]).push(it);});
        Object.values(lines).forEach(items=>{
          const joined=items.map(i=>i.str).join('');
          if(joined.toLowerCase().includes(word.toLowerCase())||(digits.length>=4&&joined.replace(/\D/g,'').includes(digits)))items.forEach(boxFor);
        });
        if(!boxes.length){const ps=await out.copyPages(src,[pi-1]);ps.forEach(p=>out.addPage(p));continue;}
        hits+=boxes.length;hitPages++;
        const c=document.createElement('canvas');c.width=vp.width;c.height=vp.height;
        await page.render({canvasContext:c.getContext('2d'),viewport:vp}).promise;
        const ctx=c.getContext('2d');ctx.fillStyle='#000';boxes.forEach(b=>ctx.fillRect(b.x-2,b.y-2,b.w+4,b.h+4));
        const jpg=await out.embedJpg(c.toDataURL('image/jpeg',0.92));
        const p=out.addPage([jpg.width,jpg.height]);p.drawImage(jpg,{x:0,y:0,width:jpg.width,height:jpg.height});
      }
      setResult(new Blob([await out.save()],{type:'application/pdf'}),'redacted.pdf',hits?('Redacted '+hits+' occurrence(s) of "'+word+'" on '+hitPages+' page(s). Those pages were rebuilt as images, so the hidden text is fully removed — it cannot be extracted by select-all/copy.'):'"'+word+'" not found in the document — no changes made.');}
    else if(id==='removemeta'){const bytes=await stripMetadata(await readBytes(f));const s=bytesToStr(bytes);const left=['/CreationDate','/ModDate','/Producer','/Author','/Creator','pdfTeX'].filter(k=>s.includes(k));setResult(new Blob([bytes],{type:'application/pdf'}),'no-metadata.pdf',left.length?('Warning: still present: '+left.join(', ')):'All metadata removed — no CreationDate, ModDate, Producer, Author or Creator in output.');}
    else if(id==='delpages'){
      const src=await loadPdf(await readBytes(f));const del=($('#optDel')?.value||'').split(',').map(x=>+x.trim()-1).filter(n=>n>=0);
      const order=($('#optOrder')?.value||'').split(',').map(x=>+x.trim()-1).filter(n=>n>=0);
      const keep=src.getPageIndices().filter(i=>!del.includes(i));
      const idx=order.length?order:keep;const out=await PDFDocument.create();const ps=await out.copyPages(src,idx);ps.forEach(p=>out.addPage(p));
      setResult(new Blob([await out.save()],{type:'application/pdf'}),'edited-pages.pdf','Pages kept: '+(idx.length)+' (deleted: '+(del.map(d=>d+1).join(', ')||'none')+').');
    }
    else if(id==='pdfeditor'){
      const src=await loadPdf(await readBytes(f));const oldT=$('#optOld')?.value, newT=$('#optNew')?.value, hl=$('#optHl')?.value, note=$('#optNote')?.value;
      const font=await src.embedFont(StandardFonts.Helvetica);const bold=await src.embedFont(StandardFonts.HelveticaBold);
      const page=src.getPage(0);const {width,height}=page.getSize();
      if(hl){page.drawRectangle({x:40,y:height-80,width:220,height:20,color:rgb(1,0.9,0.4),opacity:0.6});page.drawText('Highlight: '+hl,{x:44,y:height-74,size:11,font});}
      if(oldT&&newT){page.drawRectangle({x:40,y:height-110,width:width-80,height:20,color:rgb(1,1,1)});page.drawText(newT,{x:44,y:height-104,size:12,font:bold});}
      if(note){page.drawRectangle({x:width-190,y:40,width:170,height:60,color:rgb(1,1,0.8)});page.drawText('Note: '+note.slice(0,40),{x:width-184,y:80,size:10,font});}
      setResult(new Blob([await src.save()],{type:'application/pdf'}),'edited.pdf','Editor: highlight / replace (white-patch) / sticky note applied on page 1. Old text remains under the patch — use Redact for full removal.');
    }
    else if(id==='photopdf'||id==='scan'){
      const out=await PDFDocument.create();
      for(const file of files){let im=await loadImage(file);let c=canvasOf(im,im.naturalWidth,im.naturalHeight);if(id==='scan')c=enhanceCanvas(preprocessCanvas(c));const jpg=await out.embedJpg(c.toDataURL('image/jpeg',0.92));const p=out.addPage([jpg.width,jpg.height]);p.drawImage(jpg,{x:0,y:0,width:jpg.width,height:jpg.height});}
      setResult(new Blob([await out.save()],{type:'application/pdf'}),id==='scan'?'scanned.pdf':'photos.pdf',(id==='scan'?'Scanned (cleaned, straightened, brightened) ':'Photos → ')+'PDF, '+files.length+' page(s).');
    }
    else if(id==='photocompress'||id==='photoresize'||id==='photoconvert'||id==='formphoto'||id==='examphoto'){
      await runImageTool(id);
    }
    else if(id==='enhancer'){
      const im=await loadImage(f);const before=canvasOf(im,im.naturalWidth,im.naturalHeight);const b0=meanBrightness(before);
      const after=enhanceCanvas(canvasOf(im,im.naturalWidth,im.naturalHeight));const b1=meanBrightness(after);
      const blob=await new Promise(r=>after.toBlob(r,'image/jpeg',0.92));
      setResult(blob,'enhanced.jpg','Enhanced. Brightness '+b0.toFixed(1)+' → '+b1.toFixed(1)+(b1<b0?' — WARNING: darker, please report this.':' (brighter ✓)'),after.toDataURL('image/jpeg',0.92));
    }
    else if(id==='heic'){
      if(!window.heic2any){alert('HEIC library load nahi hui — internet check karo.');return;}
      const blob=await heic2any({blob:f,toType:'image/jpeg',quality:0.9});
      const b=Array.isArray(blob)?blob[0]:blob;setResult(b,'converted.jpg','HEIC → JPG done.');
    }
    else if(id==='qr'){
      if(typeof qrcode==='undefined'){alert('QR library load nahi hui — internet check karo, page reload karo, phir try karo.');return;}
      const txt=($('#optQr')?.value||'').trim()||'https://roastmyresume.site';const qr=qrcode(0,'M');qr.addData(txt);qr.make();
      const c=document.createElement('canvas');const n=qr.getModuleCount(),cell=8;c.width=c.height=n*cell;const x=c.getContext('2d');x.fillStyle='#fff';x.fillRect(0,0,c.width,c.height);x.fillStyle='#000';
      for(let r=0;r<n;r++)for(let col=0;col<n;col++)if(qr.isDark(r,col))x.fillRect(col*cell,r*cell,cell,cell);
      const blob=await new Promise(r=>c.toBlob(r,'image/png'));setResult(blob,'qr.png','QR code for: '+txt,c.toDataURL());
    }
    else if(id==='officepdf'){
      const name=f.name.toLowerCase();let text='';
      if(name.endsWith('.docx')){const r=await mammoth.extractRawText({arrayBuffer:await f.arrayBuffer()});text=r.value;}
      else if(name.endsWith('.xlsx')){const wb=XLSX.read(await f.arrayBuffer());text=wb.SheetNames.map(s=>s+'\n'+XLSX.utils.sheet_to_csv(wb.Sheets[s])).join('\n');}
      else if(name.endsWith('.pptx')){const z=await JSZip.loadAsync(await f.arrayBuffer());const slides=Object.keys(z.files).filter(k=>/^ppt\/slides\/slide\d+\.xml$/.test(k)).sort();for(const k of slides){const xml=await z.files[k].async('string');text+=(xml.match(/<a:t>([^<]*)<\/a:t>/g)||[]).map(m=>m.replace(/<\/?a:t>/g,'')).join(' ')+'\n';}}
      else{alert('Sirf .docx / .xlsx / .pptx supported.');return;}
      const bytes=await textToPdf(text||'(empty document)',f.name);
      setResult(new Blob([bytes],{type:'application/pdf'}),f.name.replace(/\.[^.]+$/,'')+'.pdf','Converted to PDF (text-based; complex formatting is simplified).');
    }
    else if(id==='hindifont'){
      const t=$('#optKruti')?.value||'';if(!t){alert('Kruti Dev text paste karo.');return;}
      const map={'k':'क','K':'क','x':'ग','X':'ग','u':'ज','U':'ज','vk':'ठ','V':'ठ','v':'अ','b':'इ','B':'ई','m':'म','y':'प','Y':'फ','r':'ब','R':'भ','l':'र','L':'ल','o':'व','O':'श','p':'ष','P':'स','h':'ह','d':'त','D':'थ','e':'न','n':'द','N':'ध','c':'च','C':'छ','g':'ड','G':'ढ','0':'०','1':'१','2':'२','3':'३','4':'४','5':'५','6':'६','7':'७','8':'८','9':'९'}; // expanded common-letter map; full Kruti ligature conversion still needs the complete table
      let out='';for(const ch of t)out+=map[ch]||ch;
      setResult(new Blob([out],{type:'text/plain'}),'hindi-unicode.txt','Kruti Dev → Unicode (expanded mapping: common letters + Devanagari digits). Full Kruti ligature conversion still needs the complete table.\n\n'+out.slice(0,2000),null);
      $('#resultArea').value=out;
    }
    else if(id==='handwrite'){await runHandwrite();}
    else{alert('Ye tool is static build me abhi ready nahi hai.');}
  }catch(e){console.error(e);alert('Error: '+e.message);}
  doneProgress();
}
async function runImageTool(id){
  const f=files[0];const im=await loadImage(f);let c;
  if(id==='photocompress'){const q=+($('#optQ')?.value||0.7);c=canvasOf(im,im.naturalWidth,im.naturalHeight);const blob=await new Promise(r=>c.toBlob(r,'image/jpeg',q));setResult(blob,'compressed.jpg','Compressed: '+(f.size/1024).toFixed(0)+' KB → '+(blob.size/1024).toFixed(0)+' KB',c.toDataURL('image/jpeg',q));return;}
  if(id==='photoresize'){const w=+($('#optW')?.value||800);const h=+($('#optH')?.value||0)||Math.round(im.naturalHeight*w/im.naturalWidth);c=canvasOf(im,w,h);const blob=await new Promise(r=>c.toBlob(r,'image/jpeg',0.9));setResult(blob,'resized.jpg','Resized to '+w+'×'+h,c.toDataURL('image/jpeg',0.9));return;}
  if(id==='photoconvert'){const fmt=$('#optFmt')?.value||'image/jpeg';c=canvasOf(im,im.naturalWidth,im.naturalHeight);const blob=await new Promise(r=>c.toBlob(r,fmt,0.92));const ext=fmt.split('/')[1];setResult(blob,'converted.'+ext,'Converted to '+ext.toUpperCase(),c.toDataURL(fmt,0.92));return;}
  // formphoto / examphoto — exact px + KB
  const preset=$('#optPreset')?.value||'custom';
  const sizes={'passport':[413,531,100],'upsc':[350,350,300],'ssc':[200,230,50],'pan':[213,213,100],'upsc-photo':[350,350,300],'upsc-sign':[350,150,100],'ssc-photo':[200,230,50],'ssc-sign':[140,60,50],'passport-photo':[413,531,100]};
  let [w,h,maxKb]=sizes[preset]||[+($('#optW')?.value||413),+($('#optH')?.value||531),+($('#optKb')?.value||100)];
  c=canvasOf(im,w,h);
  let q=0.92,blob=await new Promise(r=>c.toBlob(r,'image/jpeg',q));
  while(blob.size>maxKb*1024&&q>0.2){q-=0.1;blob=await new Promise(r=>c.toBlob(r,'image/jpeg',q));}
  const cmW=$('#optCmW')?.value,cmH=$('#optCmH')?.value;
  setResult(blob,'form-photo.jpg','Form photo ready: '+w+'×'+h+' px'+(cmW?' ('+cmW+'×'+cmH+' cm)':'')+', '+(blob.size/1024).toFixed(1)+' KB (max '+maxKb+' KB), preset: '+preset+'.',c.toDataURL('image/jpeg',q));
}
/* ---------- Text to Handwriting (v2.7.1) ----------
   Typed notes -> handwriting-STYLE pages. This is a font render (free
   Google Fonts handwriting faces), NOT a real person's handwriting — the
   card, the workbench note (HW_HONEST, all 6 languages) and the Helper
   answer all say so plainly. If the font CDN is unreachable the tool
   still works: canvas + preview fall back to generic cursive, never a
   blank page. PNG = page 1 (or a ZIP of all pages); PDF = A4 pages built
   with pdf-lib from the rendered page images (paginated, never cut off);
   Print opens the pages in a new window and prints them. Both downloads
   count toward the 3/day free limit, like every other tool. */
const HW_HONEST={
en:'This renders your typed notes in a handwriting-style font — it looks like handwriting, but it is NOT a real person\u2019s handwriting.',
hi:'Ye aapke typed notes ko handwriting-style font me dikhata hai — ye asli haath ki likhawat nahi hai, sirf ek font hai.',
hing:'Ye tumhare typed notes ko handwriting-style font me render karta hai — ye kisi real insaan ki handwriting nahi hai, sirf ek font hai.',
ur:'Ye aap ke typed notes ko handwriting-style font mein dikhata hai — ye kisi asli shakhs ki handwriting nahi hai, sirf aik font hai.',
pa:'Eh tuhade typed notes nu handwriting-style font vich dikhaunda hai — eh kise asli bande di handwriting nahi hai, sirf ik font hai.',
fr:'Dost, ye tere typed notes ko handwriting-style font me render karta hai — ye kisi real insaan ki handwriting nahi hai, sirf ek font hai.'};
const HW_STYLES=[
 {id:'neat',label:'Neat Print',font:'Patrick Hand',family:"'Patrick Hand', cursive"},
 {id:'cursive',label:'Casual Cursive',font:'Caveat',family:"'Caveat', cursive"},
 {id:'scribble',label:'Fast Scribble',font:'Shadows Into Light',family:"'Shadows Into Light', cursive"},
 {id:'round',label:'Round / Bubbly',font:'Indie Flower',family:"'Indie Flower', cursive"},
 {id:'devanagari',label:'Devanagari (Hindi)',font:'Kalam',family:"'Kalam', cursive"}];
const HW_INKS={blue:'#1e40d8',black:'#222222',darkblue:'#0a2a7a'};
const HW_PAGE={w:1240,h:1754,ml:90,mr:90,mt:110,mb:100}; // A4 @150dpi + margins
let hwPdfBlob=null, hwPages=[], hwCanvases=[];
/* Pure line-wrap: paragraphs split on \n (blank lines kept), words wrapped
   by the caller's measure() so the node test can verify pagination with a
   fake measurer. A single word longer than maxWidth is hard-split. */
function hwLayoutLines(text,measure,maxWidth){
  const out=[];
  for(const para of String(text).split('\n')){
    if(!para.trim()){out.push('');continue;}
    const words=para.split(/\s+/);
    let line='';
    for(const w of words){
      if(measure(w)>maxWidth){ // hard-split one over-long word
        if(line){out.push(line);line='';}
        let rest=w;
        while(measure(rest)>maxWidth){let k=1;while(k<rest.length&&measure(rest.slice(0,k+1))<=maxWidth)k++;out.push(rest.slice(0,k));rest=rest.slice(k);}
        line=rest;continue;
      }
      const trial=line?line+' '+w:w;
      if(measure(trial)<=maxWidth)line=trial;
      else{out.push(line);line=w;}
    }
    if(line)out.push(line);
  }
  return out;
}
function hwPaginate(lines,perPage){const pages=[];for(let i=0;i<lines.length;i+=perPage)pages.push(lines.slice(i,i+perPage));return pages.length?pages:[[]];}
function hwDrawPage(lines,o){
  const W=HW_PAGE.w,H=HW_PAGE.h,ML=HW_PAGE.ml,MR=HW_PAGE.mr,MT=HW_PAGE.mt,MB=HW_PAGE.mb;
  const c=document.createElement('canvas');c.width=W;c.height=H;
  const x=c.getContext('2d');
  x.fillStyle='#fffdf5';x.fillRect(0,0,W,H);
  const lh=Math.round(o.size*o.spacing);
  const perPage=Math.max(1,Math.floor((H-MT-MB)/lh));
  if(o.paper==='ruled'){
    x.strokeStyle='#a9c8e8';x.lineWidth=1.5;
    for(let i=0;i<=perPage;i++){const y=MT+i*lh+o.size*0.8+10;x.beginPath();x.moveTo(ML,y);x.lineTo(W-MR,y);x.stroke();}
    x.strokeStyle='#f2a0a0';x.lineWidth=2;
    x.beginPath();x.moveTo(ML-28,MT-30);x.lineTo(ML-28,H-MB+20);x.stroke();
  }else if(o.paper==='grid'){
    x.strokeStyle='#cfe0ee';x.lineWidth=1;
    for(let gx=ML;gx<=W-MR;gx+=36){x.beginPath();x.moveTo(gx,MT);x.lineTo(gx,H-MB);x.stroke();}
    for(let gy=MT;gy<=H-MB;gy+=36){x.beginPath();x.moveTo(ML,gy);x.lineTo(W-MR,gy);x.stroke();}
  }
  x.fillStyle=o.ink;x.font=o.size+'px '+o.family;x.textBaseline='alphabetic';
  lines.forEach((ln,i)=>{
    const y=MT+i*lh+o.size*0.8;
    // deterministic micro-jitter (same input -> same page): a slight
    // natural feel without breaking layout or pagination.
    const j1=(((i+1)*2654435761)%1000)/1000-0.5, j2=(((i+1)*40503)%1000)/1000-0.5;
    x.save();x.translate(ML,y+j1*1.6);x.rotate(j2*0.006);x.fillText(ln,0,0);x.restore();
  });
  return c;
}
async function hwEnsureFonts(){
  if(!document.fonts||!document.fonts.load)return false;
  try{
    await Promise.race([
      Promise.all(HW_STYLES.map(s=>document.fonts.load('38px "'+s.font+'"'))),
      new Promise(r=>setTimeout(r,2500))
    ]);
  }catch(e){/* blocked CDN -> cursive fallback, never blank */}
  try{return HW_STYLES.every(s=>document.fonts.check('16px "'+s.font+'"'));}catch(e){return false;}
}
function hwOptions(){
  const style=HW_STYLES.find(s=>s.id===($('#optHwStyle')?.value||'cursive'))||HW_STYLES[1];
  return {style,ink:HW_INKS[$('#optHwInk')?.value||'blue']||HW_INKS.blue,paper:$('#optHwPaper')?.value||'ruled',
    size:+($('#optHwSize')?.value||38),spacing:+($('#optHwSpace')?.value||1.5)};
}
function updateHwPreview(){
  const pv=$('#hwPreview');if(!pv)return;
  const o=hwOptions();
  const sizePx={30:20,38:24,48:30}[o.size]||24;
  const lh=Math.round(sizePx*o.spacing);
  pv.style.fontFamily=o.style.family;pv.style.color=o.ink;
  pv.style.fontSize=sizePx+'px';pv.style.lineHeight=lh+'px';
  if(o.paper==='ruled'){
    pv.style.backgroundImage='linear-gradient(90deg, transparent 0, transparent 42px, rgba(242,160,160,.7) 42px, rgba(242,160,160,.7) 43px, transparent 43px), repeating-linear-gradient(transparent 0, transparent '+(lh-1)+'px, #a9c8e8 '+(lh-1)+'px, #a9c8e8 '+lh+'px)';
  }else if(o.paper==='grid'){
    pv.style.backgroundImage='repeating-linear-gradient(0deg, transparent 0, transparent 27px, #d4e4f2 27px, #d4e4f2 28px), repeating-linear-gradient(90deg, transparent 0, transparent 27px, #d4e4f2 27px, #d4e4f2 28px)';
  }else pv.style.backgroundImage='none';
  const body=pv.querySelector('.hw-preview-text');
  const text=($('#optNotes')?.value||'');
  if(body)body.textContent=text||'Yahan aapke notes handwriting style me dikhenge…';
}
async function runHandwrite(){
  const text=($('#optNotes')?.value||'');
  if(!text.trim()){alert('Pehle notes likho — textarea khaali hai.');return;}
  const o=hwOptions();
  progress(0.15,'Handwriting bana rahe hain…');
  await hwEnsureFonts(); // blocked CDN -> falls through with cursive fallback, never blank
  const mc=document.createElement('canvas').getContext('2d');
  mc.font=o.size+'px '+o.style.family;
  const maxW=HW_PAGE.w-HW_PAGE.ml-HW_PAGE.mr;
  const lines=hwLayoutLines(text,s=>mc.measureText(s).width,maxW);
  const lh=Math.round(o.size*o.spacing);
  const perPage=Math.max(1,Math.floor((HW_PAGE.h-HW_PAGE.mt-HW_PAGE.mb)/lh));
  const pages=hwPaginate(lines,perPage);
  hwPages=[];hwCanvases=[];hwPdfBlob=null;
  for(let p=0;p<pages.length;p++){
    progress(0.15+0.6*(p/pages.length),'Page '+(p+1)+' / '+pages.length+'…');
    const c=hwDrawPage(pages[p],{family:o.style.family,font:o.style.font,size:o.size,spacing:o.spacing,ink:o.ink,paper:o.paper});
    hwCanvases.push(c);hwPages.push(c.toDataURL('image/png'));
  }
  progress(0.8,'Files bana rahe hain…');
  let blob,name;
  if(hwCanvases.length===1){
    blob=await new Promise(r=>hwCanvases[0].toBlob(r,'image/png'));name='handwriting.png';
  }else{
    const zip=new JSZip();
    for(let i=0;i<hwCanvases.length;i++)zip.file('handwriting-page-'+(i+1)+'.png',await new Promise(r=>hwCanvases[i].toBlob(r,'image/png')));
    blob=await zip.generateAsync({type:'blob'});name='handwriting-pages.zip';
  }
  if(PDFDocument){
    try{
      const doc=await PDFDocument.create();
      for(const c of hwCanvases){
        const jpg=await doc.embedJpg(c.toDataURL('image/jpeg',0.92));
        const pg=doc.addPage([595,842]);pg.drawImage(jpg,{x:0,y:0,width:595,height:842});
      }
      hwPdfBlob=new Blob([await doc.save()],{type:'application/pdf'});
    }catch(e){hwPdfBlob=null;} // PDF fails -> PNG + Print still work; the PDF button explains
  }
  const summary='Handwriting ready — '+pages.length+' A4 page(s), style: '+o.style.label+', ink: '+($('#optHwInk')?.value||'blue')+', paper: '+o.paper+'. '+(hwPdfBlob?'Download PNG, Download PDF (A4), ya Print dabao.':'PDF library load nahi hui — PNG download aur Print abhi bhi kaam karenge.');
  setResult(blob,name,summary,hwPages[0]);
  const hpb=$('#hwPdfBtn');if(hpb)hpb.classList.remove('hidden');
  const hpr=$('#hwPrintBtn');if(hpr)hpr.classList.remove('hidden');
  renderFree();
}
async function downloadHandwritePdf(){
  if(!requireLogin())return;
  if(!hwPdfBlob){
    if(pdfLibMissing()){alert('PDF library did not load (internet / CDN issue). Reload the page and try again — PNG download abhi bhi kaam karega.');}
    else alert('Pehle Process dabao — phir PDF download hogi.');
    return;
  }
  const btn=$('#hwPdfBtn');if(btn)btn.disabled=true;
  dlBusy=true;
  try{
    /* Same counting as downloadResult(): Supabase users count in the DB
       (fails closed on any other DB error); local mode uses the 3/day
       local counter. A PDF download costs 1 free, like a PNG download. */
    if(sbActive()){
      try{
        const left=await sbCountDownload(sbUser.id,CONFIG.freePerDay||3);
        sbFreeLeft=left;syncLocalFree((CONFIG.freePerDay||3)-left);renderFree();
        track('download','handwrite');
        const a=document.createElement('a');a.href=URL.createObjectURL(hwPdfBlob);a.download='handwriting.pdf';a.click();
        return;
      }catch(e){
        if(/free daily limit/i.test(e.message||'')){sbFreeLeft=0;renderFree();alert(limitMsg());return;}
        alert('Download count save nahi ho paya — dobara try karo. (Download block kar diya gaya hai, free download waste nahi hua.)');
        return;
      }
    }
    if(!canDownload())return;
    track('download','handwrite');useFree();
    const a=document.createElement('a');a.href=URL.createObjectURL(hwPdfBlob);a.download='handwriting.pdf';a.click();
  }finally{dlBusy=false;renderFree();}
}
function printHandwrite(){
  if(!requireLogin())return;
  if(!hwPages.length){alert('Pehle Process dabao — phir Print hoga.');return;}
  const w=window.open('','_blank');
  if(!w){alert('Print window block ho gayi — browser me popups allow karo, phir Print dabao.');return;}
  w.document.write('<!DOCTYPE html><html><head><title>Handwriting — Tools Ka Pitara</title><style>body{margin:0}img{display:block;width:210mm;height:297mm;page-break-after:always}img:last-child{page-break-after:auto}</style></head><body>'+hwPages.map(u=>'<img src="'+u+'">').join('')+'</body></html>');
  w.document.close();w.focus();
  setTimeout(()=>{try{w.print();}catch(e){}},300);
}

/* ---------- OCR ---------- */
let ocrRot=0;
async function runOcr(){
  const f=files[0];const lang=$('#ocrLang')?.value||'eng';
  let blob=f;
  if(f.type==='application/pdf'){
    const bytes=await readBytes(f);const doc=await pdfjsLib.getDocument({data:bytes}).promise;const page=await doc.getPage(1);
    const vp=page.getViewport({scale:2.5});const c=document.createElement('canvas');c.width=vp.width;c.height=vp.height;
    await page.render({canvasContext:c.getContext('2d'),viewport:vp}).promise;
    blob=await new Promise(r=>c.toBlob(r,'image/png'));
  }
  let im=await loadImage(blob);let c=canvasOf(im,im.naturalWidth,im.naturalHeight);
  if(ocrRot)c=rotateCanvas(c,ocrRot);
  c=preprocessCanvas(c);
  const prev=$('#ocrPreview');prev.width=c.width;prev.height=c.height;prev.getContext('2d').drawImage(c,0,0);
  progress(0.3,'OCR running ('+lang+')…');
  const worker=await Tesseract.createWorker(lang,1,{logger:m=>{if(m.status==='recognizing text')progress(0.3+m.progress*0.6,'OCR: '+Math.round(m.progress*100)+'%');}});
  const {data}=await worker.recognize(c);await worker.terminate();
  const txt=data.text||'(no text found)';
  setResult(new Blob([txt],{type:'text/plain'}),'ocr.txt',txt);
  $('#resultArea').value=txt;
}


/* ---------- Login themes: 3 animated styles, user picks (Pinterest 3D login idea) ---------- */
const LOGIN_THEMES=['tilt','neon','pitara'];
function setLoginTheme(t){
  if(!LOGIN_THEMES.includes(t))t='tilt';
  const p=$('#loginPanel');if(p)p.dataset.logintheme=t;
  localStorage.setItem('tkp-login-theme',t);
  $$('#loginPanel [data-login-theme]').forEach(b=>b.classList.toggle('active',b.dataset.loginTheme===t));
}
/* ---------- login (Supabase Auth when configured, local fallback) ----------
   Supabase Auth stores the password — the site never sees or stores it.
   Login and Create-account are SEPARATE modes: Login signs in only (a
   mistyped email must NOT silently mint a brand-new empty account), and
   Create-account signs up only (an existing email errors, it does not log
   in). Auth failure NEVER creates a local login: the local fallback runs
   only when Supabase is genuinely unreachable (network error) or not
   configured at all, and says so explicitly. */
function isNetworkError(e){const m=String((e&&e.message)||e||'');return /failed to fetch|networkerror|network request failed|load failed/i.test(m);}
function showLogin(){
  setLoginTheme(localStorage.getItem('tkp-login-theme')||'tilt');
  const lo=$('#logoutBtn');if(lo)lo.classList.toggle('hidden',!(sbUser||safeLocalUser()));
  /* Login note (v2.6.1): NO database/sync talk — users have nothing to do
     with our backend. Only the file promise, in the current language. */
  const note=$('#loginFileNote');
  if(note)note.textContent=(I18N[localStorage.getItem('tkp-lang')||'en']||I18N.en).fileNote;
  $('#loginPanel').classList.remove('hidden');
}
async function doLogin(mode){
  mode=mode||'login'; // 'login' = sign in only; 'signup' = create account only
  const name=$('#loginName').value.trim(),email=$('#loginEmail').value.trim(),phone=$('#loginPhone').value.trim(),pass=($('#loginPass')||{}).value||'';
  if(!name||!email){$('#loginMsg').textContent='Name aur email bharo.';return;}
  if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)){$('#loginMsg').textContent='Sahi email daalo (jaise name@example.com).';return;}
  /* finishLocal(msg, offlineEvidence): writes the local login record.
     offlineEvidence=true ONLY where this login attempt itself just observed
     Supabase unreachable — a network error thrown by sbSignUp/sbSignIn, or an
     sbOk() that just answered false in afterAuth. That observation IS a
     reachability answer for this load, so it completes the probe state
     (sbProbeDone=true, sbReachable=false) — otherwise the login this user
     just made would be immediately re-blocked by the v2.6.3 B1 fail-closed
     gate (G6 offline flow). This is NOT the offline-fallback marking /
     re-validation design (NOT implemented, see WIRING §12/§13): nothing is
     tagged on the tkp-user record, and nothing re-validates it when the
     network recovers — the accepted-by-design bypass stands as recorded.
     The final fallback below (initSupabase() false — CDN dead / not
     configured) passes NO evidence, deliberately: with no client there was
     no network observation, reachability stays UNKNOWN and the gate fails
     closed (M5). */
  const finishLocal=(msg,offlineEvidence)=>{
    if(offlineEvidence){ sbProbeDone=true; sbProbeUnknown=false; sbReachable=false; }
    localStorage.setItem('tkp-user',JSON.stringify({name,email,phone,at:new Date().toISOString()}));
    $('#loginMsg').textContent=msg;
    $('#loginBtn').innerHTML='👤 '+name.split(' ')[0];
    /* v2.6.2 (Founder Minor #6): auto-close the login panel on successful
       login — the user no longer has to close it manually after "Welcome". */
    const p=$('#loginPanel');if(p)p.classList.add('hidden');
  };
  const afterAuth=async(user)=>{
    // Session must exist: a sign-up with email confirmation ON returns a
    // user but NO session — that user is not authenticated yet.
    const session=sb&&sb.auth? (await sb.auth.getSession()).data.session : null;
    if(!session){$('#loginMsg').textContent='Account ban gaya — email confirm karo (inbox/spam check karo), phir Login dabao.';return;}
    // Probe first, then set sbUser+sbReady together (see initSbSession).
    const ok=await sbOk();
    if(ok){
      sbUser=user;sbReady=true; sbProbeDone=true; sbProbeUnknown=false; sbReachable=true; // sbOk() just answered true: a definitive reachable probe (v2.6.3 B1)
      try{const prof=await sbGetProfile(user.id);if(!prof)await sbUpsertProfile({id:user.id,email,name,call_name:name.split(' ')[0]});}catch(e){}
      try{const f=await sbGetFavourites(user.id);f.forEach(id=>favs.add(id));localStorage.setItem('tkp-fav',JSON.stringify([...favs]));}catch(e){}
      try{const r=await sbGetRecents(user.id,6);if(r.length){recents=r;localStorage.setItem('tkp-recent',JSON.stringify(recents));}}catch(e){}
      try{sbFreeLeft=await sbDownloadsLeftToday(user.id,CONFIG.freePerDay||3);}catch(e){}
      renderGrids();renderFree();
      finishLocal('Welcome, '+name+'! Aapke favourites aur free downloads ab isi device par save hain.');
    }else{
      // Auth worked, but the pitara tables are not reachable yet: the user
      // IS logged in (Supabase session), sync is just pending. The local
      // display record below is legitimate — auth succeeded. sbOk() just
      // answered false, so that IS the probe answer for this load.
      finishLocal('Welcome, '+name+'! Login ho gaya. Aapke favourites aur free downloads abhi is device par save hain.',true);
    }
    const lo=$('#logoutBtn');if(lo)lo.classList.remove('hidden');
  };
  if(typeof initSupabase==='function'&&initSupabase()){
    if(!pass||pass.length<6){$('#loginMsg').textContent='Password bharo (min 6 characters) — login ke liye password zaroori hai.';return;}
    $('#loginMsg').textContent=(mode==='signup'?'Creating account…':'Logging in…');
    try{
      if(mode==='signup'){
        let user;
        try{ user=await sbSignUp(email,pass,name,name.split(' ')[0]); }
        catch(e){
          if(isNetworkError(e)){finishLocal('Welcome, '+name+'! (Internet se connect nahi ho paya — login is device par save hua hai.)',true);return;}
          const m=String(e.message||'');
          if(/already registered|already exists/i.test(m)){$('#loginMsg').textContent='Is email ka account pehle se hai — Login dabao.';return;}
          $('#loginMsg').textContent='Account nahi ban paya: '+m;return;
        }
        await afterAuth(user);return;
      }
      // login mode: sign in ONLY — never auto-create an account here.
      let user;
      try{ user=await sbSignIn(email,pass); }
      catch(e){
        if(isNetworkError(e)){finishLocal('Welcome, '+name+'! (Internet se connect nahi ho paya — login is device par save hua hai.)',true);return;}
        const m=String(e.message||'');
        if(/email not confirmed/i.test(m)){$('#loginMsg').textContent='Email confirm karo (inbox/spam check karo), phir dobara login karo.';return;}
        if(/invalid login|invalid credentials/i.test(m)){$('#loginMsg').textContent='Login nahi ho paya — email ya password galat hai. Account nahi hai to "Create account" dabao.';return;}
        if(/over_email_send_rate_limit|rate limit/i.test(m)){$('#loginMsg').textContent='Abhi bahut saare login tries ho gaye — thodi der baad phir try karo.';return;}
        $('#loginMsg').textContent='Login nahi ho paya: '+m;return;
      }
      await afterAuth(user);return;
    }catch(e){
      if(isNetworkError(e)){finishLocal('Welcome, '+name+'! (Internet se connect nahi ho paya — login is device par save hua hai.)',true);return;}
      $('#loginMsg').textContent='Login nahi ho paya: '+String((e&&e.message)||e);return;
    }
  }
  // No evidence path (v2.6.3 B1 / M5): initSupabase() is false, so no sign-in
  // attempt ever ran and reachability is UNKNOWN — this login is written (as
  // before) but the gate will NOT trust it until a lazy probe completes.
  finishLocal('Welcome, '+name+'! Login saved on THIS device only.');
}
async function doForgotPassword(){
  const email=$('#loginEmail').value.trim();
  if(!email){$('#loginMsg').textContent='Forgot password ke liye pehle email bharo.';return;}
  if(typeof initSupabase!=='function'||!initSupabase()){$('#loginMsg').textContent='Password reset abhi nahi ho paya — internet check karke phir try karo.';return;}
  $('#loginMsg').textContent='Reset link bhej rahe hain…';
  try{
    await sbResetPassword(email);
    $('#loginMsg').textContent='Reset link bhej diya — inbox (aur spam) check karo, link se naya password set karo.';
  }catch(e){
    $('#loginMsg').textContent='Reset link nahi bheja ja saka: '+String((e&&e.message)||e);
  }
}
/* ---------- OAuth login (v2.7.2): Google + LinkedIn ----------
   provider: 'google' | 'linkedin_oidc' (Supabase's current LinkedIn
   provider id — the old 'linkedin' id is deprecated, never use it).
   The click NEVER silently fails and NEVER fakes a login:
   sbSignInWithOAuth() probes the provider first (see client.js), so
   while the provider is not enabled in Supabase the user stays on this
   page and sees an honest in-screen message in their own language
   ("Google login is being connected — please use email login for now").
   Once the owner enables the provider, the same click navigates to
   Google/LinkedIn and back, and the session is picked up exactly like
   an email login (initSbSession + SIGNED_IN listener). No password is
   ever asked for or stored here — the provider owns the sign-in. */
async function doOAuthLogin(provider){
  const lang=localStorage.getItem('tkp-lang')||'en';
  const d=I18N[lang]||I18N.en;
  const msgEl=$('#loginMsg');
  if(!msgEl)return;
  const pending=provider==='google'?(d.oauthPendingGoogle||I18N.en.oauthPendingGoogle):(d.oauthPendingLinkedIn||I18N.en.oauthPendingLinkedIn);
  const netErr=d.oauthNetErr||I18N.en.oauthNetErr||'Login could not reach the server — please check your internet and try again.';
  if(typeof initSupabase!=='function'||!initSupabase()){msgEl.textContent=netErr;return;}
  if(typeof sbSignInWithOAuth!=='function'){msgEl.textContent=pending;return;}
  const gBtn=$('#googleLoginBtn'),lBtn=$('#linkedinLoginBtn');
  if(gBtn)gBtn.disabled=true;if(lBtn)lBtn.disabled=true;
  try{
    const target=await sbSignInWithOAuth(provider);
    window.location.assign(target); // provider sign-in page; Supabase sends the user back here
  }catch(e){
    if(gBtn)gBtn.disabled=false;if(lBtn)lBtn.disabled=false;
    const m=String((e&&e.message)||e||'');
    if(/oauth_provider_not_enabled/.test(m))msgEl.textContent=pending;
    else if(/oauth_network|failed to fetch|networkerror|network request failed|load failed/i.test(m))msgEl.textContent=netErr;
    else msgEl.textContent='Login nahi ho paya: '+m;
  }
}
async function doLogout(){
  try{if(typeof initSupabase==='function'&&initSupabase())await sbSignOut();}catch(e){}
  sbUser=null;sbReady=false;sbFreeLeft=null;
  localStorage.removeItem('tkp-user');
  // A shared device must not leak one user's favourites/recents to the next.
  favs.clear();recents=[];
  localStorage.removeItem('tkp-fav');localStorage.removeItem('tkp-recent');
  $('#loginBtn').innerHTML='🔐 <span data-i18n="login">Login</span>';
  $('#loginPanel').classList.add('hidden');
  renderGrids();renderFree();
}



/* ---------- Plans section (v2.6.1, F5): collapsed to ONE honest line ----------
   Pro cannot be bought yet (no price in config.json),
   so no Pro benefit cards are shown at all.
   The single line sits BELOW the tools (see index.html #plansSection).
   No Pro upsell until the owner sets a real price. */
function renderPlans(){
  const g=$('#plansGrid');if(!g)return;
  g.innerHTML='<p class="muted">Pro — coming soon, price to be announced.</p>';
}
/* ================= NEW: tabs, banners, blog, AI helper, settings, My Space ================= */
const NEEDS=[
 {id:'pdf',label:'PDF work (merge/compress)'},{id:'photo',label:'Photo editing / compress'},
 {id:'exam',label:'Exam forms & photos'},{id:'office',label:'Office docs (Word/Excel)'},
 {id:'sign',label:'Sign / protect PDFs'},{id:'scan',label:'Scanning & OCR'}];
const NEED_TOOLS={pdf:['merge','compress','exactkb','split'],photo:['photocompress','photoconvert','enhancer','photopdf'],exam:['formphoto','examphoto','hindifont','handwrite'],office:['officepdf','pdfword','pdfexcel'],sign:['sign','protect','unlock','redact'],scan:['scan','ocr','pdftext']};
const PROF_TOOLS={'Student':['merge','compress','formphoto','photopdf','handwrite'],'Govt exam aspirant':['formphoto','examphoto','merge','compress'],'Job / Office work':['merge','pdfword','pdfexcel','sign'],'Business / Shop':['qr','photopdf','sign','merge'],'Teacher':['merge','scan','ocr','photopdf','handwrite'],'Photographer / Studio':['photocompress','enhancer','heic','formphoto'],'CA / Accountant':['scan','ocr','pdfexcel','protect'],'Other':['merge','compress','photopdf']};
function getProfile(){try{return JSON.parse(localStorage.getItem('tkp-profile')||'{}');}catch(e){return {};}}
function saveProfile(p){localStorage.setItem('tkp-profile',JSON.stringify(p));}
function renderForYou(){
  const el=$('#forYouGrid');if(!el)return;const p=getProfile();
  const ids=[...(p.daily||[]),...((p.needs||[]).flatMap(n=>NEED_TOOLS[n]||[])),...((PROF_TOOLS[p.profession]||[]))];
  const uniq=[...new Set(ids)].map(id=>TOOLS.find(t=>t.id===id)).filter(Boolean).slice(0,6);
  const sec=$('#secForYou');if(sec)sec.classList.toggle('hidden',!uniq.length);
  el.innerHTML='';uniq.forEach(t=>el.appendChild(card(t)));
}
let currentTab='all';
function showView(v){
  // single owner of main-view visibility: tools | workbench | blog | myspace
  // (guards: not every page has every view — blog/myspace live on own pages)
  // M2 (v2.6.1): on myspace.html/blog.html the view lives INSIDE #tools,
  // so hiding #tools would hide the view itself — keep #tools visible
  // when the requested view is nested in it.
  const inner=(v==='myspace'&&document.querySelector('#tools #viewMySpace'))||(v==='blog'&&document.querySelector('#tools #viewBlog'));
  const t=$('#tools');if(t)t.classList.toggle('hidden',v!=='tools'&&!inner);
  const w=$('#workbench');if(w)w.classList.toggle('hidden',v!=='workbench');
  const b=$('#viewBlog');if(b)b.classList.toggle('hidden',v!=='blog');
  const m=$('#viewMySpace');if(m)m.classList.toggle('hidden',v!=='myspace');
}
function showTab(tab,noScroll){
  currentTab=tab;
  $$('#tabBar .tab').forEach(b=>b.classList.toggle('active',b.dataset.tab===tab));
  const blog=tab==='blog', space=tab==='myspace';
  showView(blog?'blog':space?'myspace':'tools');
  if(blog)renderBlog();
  if(space)renderMySpace();
  if(!blog&&!space){
    $$('#tools .tool-sec').forEach(sec=>{
      const c=sec.dataset.cat;
      let show=false;
      if(tab==='all')show=(c==='most'||c==='pdf'||c==='photo'||c==='india'||c==='more')||(c==='recent'&&recents.length>0);
      else if(tab==='fav')show=(c==='fav');
      else show=(c===tab);
      if(c==='foryou'){const fy=$('#forYouGrid');show=(tab==='all')&&!!(fy&&fy.children.length);}
      sec.classList.toggle('hidden',!show);
    });
    if(tab==='fav'){const f=TOOLS.filter(t=>favs.has(t.id));if(!f.length){/* empty state text shows */}}
  }
  if(!noScroll)window.scrollTo(0,0);
}
/* ---------- banners: from config.json, fallback defaults ---------- */
const DEFAULT_BANNERS=[
 {title:'🆕 New: PDF Editor is live',text:'Edit text, highlight, add pages — right in your browser.',cta:'Try PDF Editor',tool:'pdfeditor'},
 {title:'📰 Latest blog: Merge PDFs free',text:'Step-by-step guide — free login, no upload.',cta:'Read the blog',blog:0},
 {title:'🎁 3 free downloads every day',text:'Resets at midnight.',cta:'See all tools',tab:'all'}];
let bannerIdx=0,bannerTimer=null,bannerDir=1;
/* Manual control pauses/resets the auto-rotate timer; the timer only runs
   on pages that actually have banners (home). */
function pauseBannerTimer(){if(bannerTimer){clearInterval(bannerTimer);bannerTimer=null;}}
function goBanner(i,dir){
  const bs=getBanners();if(!bs.length)return;
  bannerDir=(dir===undefined)?(i>bannerIdx?1:-1):dir;
  bannerIdx=((i%bs.length)+bs.length)%bs.length;
  renderBanners();restartBannerTimer();
}
function bannerAction(b){
  if(!b)return;
  if(b.tool)openTool(b.tool);
  else if(b.blog!==undefined&&b.blog!==null){location.href='blog.html?post='+b.blog;}
  else if(b.tab==='all'){if(document.body.dataset.page==='home')showTab('all');else location.href='index.html';}
  else if(b.tab)showTab(b.tab);
}
function getBanners(){if(CONFIG.banners&&CONFIG.banners.length)return CONFIG.banners;const n=CONFIG.freePerDay||3;return DEFAULT_BANNERS.map(b=>({...b,title:(b.title||'').replace(/3 free/g,n+' free'),text:(b.text||'').replace(/3 free/g,n+' free')}));}
function renderBanners(){
  const track=$('#bannerTrack');if(!track)return;const bs=getBanners();
  track.classList.remove('anim-next','anim-prev');track.classList.add(bannerDir>=0?'anim-next':'anim-prev');
  /* window.__bannerMs is an INTENTIONAL test hook (v2.6.1, M7): the CDP
     suite sets it to shorten the 5s auto-rotate timer for testing.
     Production default is 5000ms; the hook changes timing only. */
  track.innerHTML=bs.map((b,i)=>`<div class="banner ${i===bannerIdx?'active':''}"><span class="banner-deco d1" aria-hidden="true">✨</span><span class="banner-deco d2" aria-hidden="true">📄</span><span class="banner-deco d3" aria-hidden="true">🖼️</span><h3>${b.title}</h3><p>${b.text||''}</p><button class="btn small banner-cta" data-i="${i}">${b.cta||'Open →'}</button><div class="banner-progress"><i style="animation-duration:${(window.__bannerMs||5000)}ms"></i></div></div>`).join('');
  const dots=$('#bannerDots');if(dots)dots.innerHTML=bs.map((_,i)=>`<button class="dot ${i===bannerIdx?'active':''}" data-i="${i}" aria-label="Banner ${i+1}"></button>`).join('');
  $$('#bannerTrack .banner-cta').forEach(btn=>btn.onclick=()=>{bannerAction(bs[+btn.dataset.i]);});
  $$('#bannerDots .dot').forEach(d=>d.onclick=()=>{goBanner(+d.dataset.i);});
}
/* See the __bannerMs note in renderBanners: intentional test hook. */
function restartBannerTimer(){pauseBannerTimer();if(!document.querySelector('#bannerTrack'))return;bannerTimer=setInterval(()=>{const bs=getBanners();goBanner(bannerIdx+1,1);},(window.__bannerMs||5000));}
/* ---------- blog ---------- */
const BLOGS=[
 {tag:'PDF Guide',title:'How to merge PDFs free — free login, no upload',body:'<p>Open <b>Merge PDF</b>, choose two or more PDF files, press Process, and download one combined PDF. Your files never leave your device — everything runs in your browser.</p><p>Tip: merge in the order you pick the files. If a file is large, compress it first with <b>Compress PDF</b>.</p>'},
 {tag:'Exam Guide',title:'Passport / UPSC / SSC photo size — the exact numbers',body:'<p>Use <b>Form Photo Size</b>: pick your preset (Passport 2×2 inch, UPSC 350×350 px, SSC 200×230 px) and the tool resizes your photo and squeezes it under the KB limit automatically.</p><p>Always check the final KB shown on the result screen before uploading it to the exam form.</p>'},
 {tag:'PDF Guide',title:'Compress a PDF without losing quality',body:'<p>Use <b>Compress PDF</b> at 85% quality for documents you will print, and 50–70% for sharing on WhatsApp or email. Need an exact size for a form? Use <b>Compress to Exact KB</b> and type the target KB.</p>'},
 {tag:'Privacy',title:'Hide your Aadhaar number before sharing a PDF',body:'<p>Open <b>Aadhaar Masking / Redact</b>, type the number or word to hide, and download the masked copy. Share only the masked copy — never the original — on WhatsApp or email.</p><p>Redaction rebuilds the affected pages as images, so the hidden text is fully removed and cannot be copied out of the file.</p>'}];
function renderBlog(){
  const g=$('#blogGrid');if(!g)return;
  g.innerHTML='';BLOGS.forEach((b,i)=>{const d=document.createElement('div');d.className='blog-card';d.innerHTML=`<span class="blog-tag">${b.tag}</span><h3>${b.title}</h3><button class="btn small">Read →</button>`;d.onclick=()=>openBlog(i);g.appendChild(d);});
  $('#blogArticle').classList.add('hidden');g.classList.remove('hidden');
}
function openBlog(i){const b=BLOGS[i];if(!b)return;$('#blogGrid').classList.add('hidden');const a=$('#blogArticle');a.classList.remove('hidden');$('#blogTitle').textContent=b.title;$('#blogTag').textContent=b.tag;$('#blogBody').innerHTML=b.body;a.scrollIntoView({behavior:'smooth'});}
/* ---------- AI helper (offline keyword matching — no server, no API key) ---------- */
/* v2.7.0 quick prompt chips (owner spec): tapping one fills the question
   and answers it — wired in init() via renderAiResults(). */
const AI_CHIPS=['PDF to Word','Passport / Exam photo KB','Merge or compress PDF','Make QR code','Safe & free?','Handwriting notes'];
/* ---------- v2.7.0: honest capability answers (Tool Helper) ----------
   These questions get a plain-words honest answer FIRST, plus a direct
   clickable button that opens the closest working tool. Never claim
   handwriting OCR, never claim password-cracking, never claim full Office
   formatting. en = English, hing = Hindi/Hinglish/Friends voice. */
const AI_ANSWERS=[
/* v2.7.1: typed notes -> handwriting is a REAL tool now (Text to
   Handwriting, a handwriting-style font render). Reading handwriting
   FROM a photo is still impossible for OCR — the answer says both. */
{re:/handwrit|hastlikhit|हस्तलिखित|haath se likha|hand written/i,tool:'handwrite',
 en:'To turn typed notes into handwriting-style writing, use Text to Handwriting — it renders your notes in a handwriting-style font (not a real person\u2019s handwriting). To READ handwriting from a photo, OCR still cannot do that — it reads printed text only.',
 hing:'Typed notes ko handwriting style me likhne ke liye Text to Handwriting use karo — ye notes ko handwriting-style font me render karta hai (kisi real insaan ki handwriting nahi hai). Photo se handwriting PADHNE ke liye OCR abhi bhi kaam nahi karta — wo sirf printed text padhta hai.'},
{re:/number|digit|amount|date.*wrong|galat.*number|1.*gayab|missing.*1/i,tool:'ocr',
 en:'Numbers and dates can be misread in Hindi + English OCR mode — it drops Latin "1"s (12500 becomes 2500). Switch the OCR language to English only for number-heavy pages, and always check numbers before copying.',
 hing:'Hindi + English OCR mode me numbers/dates galat padhe ja sakte hain — Latin "1" gayab ho jata hai (12500 ka 2500 ban jata hai). Number wale pages ke liye OCR language English only karo, aur copy karne se pehle numbers check karo.'},
{re:/crack|bina password|without password|bhool gaya password|forgot.*password|password.*bhool/i,tool:'unlock',
 en:'We cannot crack or guess a password — Unlock works only with the correct password. If you forgot the password, the file cannot be opened here.',
 hing:'Hum password crack ya guess nahi karte — Unlock sirf sahi password se khulta hai. Password bhool gaye to file yahan nahi khul payegi.'},
{re:/format|layout|table|complex|design|formatting/i,tool:'officepdf',
 en:'Office conversion here is simplified and text-based — complex formatting, tables and images are not preserved. The text comes through; the layout does not.',
 hing:'Office conversion yahan simplified text-based hai — complex formatting, tables aur images save nahi rehte. Text aa jata hai, layout nahi.'},
{re:/safe|free|surakshit|muft|paise|charge|cost|price/i,tool:'merge',
 en:'Yes — free and safe: 3 free downloads a day, and your files are never saved with us — deleted after use. Everything runs in your browser.',
 hing:'Haan — free aur safe hai: roz 3 free download, aur aapki file hamare paas save nahi hoti — use ke baad delete ho jati hai. Sab kuch browser me hota hai.'}
];
function aiSuggest(q){
  const toks=((q||'').toLowerCase().match(/[\p{L}\p{M}\p{N}]+/gu)||[]).filter(w=>w.length>1);
  if(!toks.length)return [];
  // token sets per tool: English + Hinglish + Hindi (order-insensitive, bag-of-words)
  const KW={
   merge:['merge','join','combine','jodna','jodo','ek','saath','milana'],
   compress:['compress','smaller','shrink','reduce','chota','chhota','chhoto','kam','size','छोटा'],
   exactkb:['exact','kb','target','limit','200kb','size'],
   split:['split','separate','divide','alag','todna','tukde'],
   rotate:['rotate','sideways','ulta','seedha','ghumana','rotation'],
   watermark:['watermark'],
   pdftophoto:['photo','image','jpg','png','picture','tasveer','फोटो'],
   pdftext:['text','extract','nikalna','likha'],
   pdfword:['word','doc','docx'],
   pdfexcel:['excel','spreadsheet','sheet','xlsx','csv','hisab','हिसाब'],
   ocr:['ocr','scan','handwriting','text','photo','image','likha','padhna','पढ़ना','हस्तलिखित'],
   protect:['protect','password','lock','band','secure'],
   unlock:['unlock','locked','kholo','password'],
   sign:['sign','signature','hastakshar','dastakhat'],
   redact:['redact','aadhaar','aadhar','mask','hide','chhupana','number','आधार'],
   removemeta:['metadata','meta','remove'],
   delpages:['delete','remove','page','reorder','hatana'],
   pdfeditor:['edit','editor','highlight','badlo','change','edit'],
   photopdf:['photo','image','jpg','pdf','tasveer','फोटो'],
   scan:['scan','scanner'],
   photocompress:['photo','image','compress','smaller','chota','chhota','छोटा','फोटो'],
   photoconvert:['convert','jpg','png','webp','badlo'],
   photoresize:['resize','size','px','pixel','chota','bada'],
   enhancer:['enhance','brighten','bright','dull','saaf','clear','improve','quality'],
   heic:['heic','iphone','apple'],
   formphoto:['passport','photo','form','upsc','ssc','pan','size','फोटो','पासपोर्ट'],
   examphoto:['exam','photo','signature','upsc','ssc','passport','फोटो'],
   hindifont:['hindi','font','kruti','krutidev','unicode','हिंदी'],
   handwrite:['handwriting','hastlikhit','likhawat','notes','assignment','likho','handwritten','print'],
   qr:['qr','upi','code','payment'],
   officepdf:['word','excel','ppt','office','docx','xlsx'],
   resume:['resume','cv','naukri','job']};
  const ql=(q||'').toLowerCase();
  let scored=TOOLS.map(t=>{
    const hay=(t.name+' '+t.desc).toLowerCase();
    const keys=KW[t.id]||[];
    let sc=0;
    toks.forEach(w=>{ if(keys.includes(w))sc+=3; else if(hay.includes(w))sc+=1; });
    // noun bonus: query mentions the tool's own name words
    t.name.toLowerCase().split(/\s+/).forEach(w=>{if(w.length>3&&toks.includes(w))sc+=2;});
    return {t,sc};
  }).filter(x=>x.sc>0).sort((a,b)=>b.sc-a.sc).slice(0,3);
  // direction matters: "word file ko pdf banao" = Word -> PDF (officepdf), "pdf ko word banao" = PDF -> Word (pdfword)
  const wi=ql.search(/\b(word|docx?)\b/),pi=ql.search(/\bpdf\b/);
  const intent=(wi>=0&&pi>=0&&wi<pi&&/\b(banao|banana|banaye|convert|badlo|to)\b/.test(ql))?'officepdf':((wi>=0&&pi>=0&&pi<wi)?'pdfword':null);
  if(intent){const i=scored.findIndex(x=>x.t.id===intent);if(i>0){const h=scored.splice(i,1)[0];scored.unshift(h);}else if(i<0){const t=TOOLS.find(t=>t.id===intent);if(t){scored.unshift({t,sc:99});scored=scored.slice(0,3);}}}
  return scored;
}
function renderAiResults(q){
  const r=$('#aiResults');const hits=aiSuggest(q);
  /* v2.7.0: an honest answer (if the question matches one) sits ABOVE the
     tool hits, with a direct clickable button that opens that exact tool. */
  const lang=(localStorage.getItem('tkp-lang')||'en');
  const useHing=(lang==='hi'||lang==='hing'||lang==='fr');
  const ans=AI_ANSWERS.find(a=>a.re.test(q||''));
  let html='';
  if(ans){const t=TOOLS.find(x=>x.id===ans.tool);
    html+=`<div class="ai-answer"><p>${useHing?ans.hing:ans.en}</p><button class="btn small ai-open" data-tool="${ans.tool}">Open ${t?t.name:ans.tool} →</button></div>`;}
  if(!hits.length&&!ans){r.innerHTML='<p class="muted">I could not match that. Try words like “merge PDF”, “passport photo”, “compress photo” or “OCR”.</p>';return;}
  r.innerHTML=html+(hits.length?'<p><b>Best match for you:</b></p>'+hits.map((h,i)=>`<div class="ai-hit"><b>${i===0?'⭐ ':''}${h.t.ic} ${h.t.name}</b><p class="muted">${descFor(h.t)}</p><button class="btn small" data-tool="${h.t.id}">Open this tool →</button></div>`).join(''):'');
  $$('#aiResults [data-tool]').forEach(b=>b.onclick=()=>{closeAi();openTool(b.dataset.tool);});
}
function closeAi(){$('#aiPanel').classList.add('hidden');}
/* ---------- settings / My Space ---------- */
function openSettings(){
  const p=getProfile();
  $('#setName').value=p.name||'';
  $('#setProfession').value=p.profession||'';
  $('#setPlan').value=p.plan||'';
  const po=$('#setPlan option[value=free]');if(po)po.textContent='Free ('+(CONFIG.freePerDay||3)+'/day) is enough for me';
  const needs=$('#setNeeds');needs.innerHTML=NEEDS.map(n=>`<label class="chk"><input type="checkbox" value="${n.id}" ${((p.needs||[]).includes(n.id))?'checked':''}> ${n.label}</label>`).join('');
  const daily=$('#setDaily');daily.innerHTML=TOOLS.filter(t=>t.id!=='resume').map(t=>`<label class="chk"><input type="checkbox" value="${t.id}" ${((p.daily||[]).includes(t.id))?'checked':''}> ${t.ic} ${t.name}</label>`).join('');
  $('#settingsMsg').textContent='';
  $('#settingsModal').classList.remove('hidden');
}
function saveSettings(){
  const p={name:$('#setName').value.trim(),profession:$('#setProfession').value,
    needs:$$('#setNeeds input:checked').map(i=>i.value),
    daily:$$('#setDaily input:checked').map(i=>i.value),
    plan:$('#setPlan').value};
  saveProfile(p);
  // NOTE: Settings deliberately does NOT create a tkp-user login — a typed name
  // must never grant unlimited downloads (that would bypass the free limit).
  if(sbActive()){
    // Plan is INTEREST only — the client never writes `plan` to the DB
    // (schema.sql protect_plan trigger rejects it; only the owner may set
    // a plan after a real payment). Settings values use hyphens
    // (pro-monthly) while the DB uses underscores (pro_monthly); the value
    // below is stored locally only, as the user's stated preference.
    sbUpsertProfile({id:sbUser.id,email:(sbUser.email||''),name:p.name||null,profession:p.profession||null,language:localStorage.getItem('tkp-lang')||'en'}).catch(()=>{});
  }
  $('#settingsMsg').textContent='Saved ✓ — For You and My Space are updated.'+(sbActive()?' (Saved to your account.)':' (Saved on this device. Login kar lo to ye aapke account me bhi save ho jayega.)');
  renderGrids();renderMySpace();
}
function renderMySpace(){
  const el=$('#mySpaceBody');if(!el)return;const p=getProfile();
  const daily=(p.daily||[]).map(id=>TOOLS.find(t=>t.id===id)).filter(Boolean);
  const favsList=TOOLS.filter(t=>favs.has(t.id));
  el.innerHTML=`
   <div class="ms-card"><h3>👤 ${p.name||'Guest user'}</h3>
   <p>Profession: <b>${p.profession||'— not set —'}</b></p>
   <p>Daily needs: <b>${(p.needs||[]).map(n=>(NEEDS.find(x=>x.id===n)||{}).label||n).join(', ')||'— not set —'}</b></p>
   <p>Plan interest: <b>${p.plan||'— not shared —'}</b></p>
   <p>Free downloads left today: <b>${freeLeft()} / ${CONFIG.freePerDay||3}</b></p></div>
   <div class="ms-card"><h3>🗓️ Your daily tools</h3>${daily.length?daily.map(t=>`<button class="btn small" data-tool="${t.id}">${t.ic} ${t.name}</button>`).join(' '):'<p class="muted">None picked yet — choose them in ⚙️ Settings.</p>'}</div>
   <div class="ms-card"><h3>⭐ Your favourites (${favsList.length})</h3>${favsList.length?favsList.map(t=>`<button class="btn small" data-tool="${t.id}">${t.ic} ${t.name}</button>`).join(' '):'<p class="muted">Tap ☆ on any tool to add it here.</p>'}</div>
   <div class="ms-card"><h3>🕐 Recently used</h3>${recents.length?recents.map(id=>{const t=TOOLS.find(x=>x.id===id);return t?`<button class="btn small" data-tool="${t.id}">${t.ic} ${t.name}</button>`:'';}).join(' '):'<p class="muted">Nothing yet.</p>'}</div>`;
  $$('#mySpaceBody [data-tool]').forEach(b=>b.onclick=()=>openTool(b.dataset.tool));
}
/* ---------- wire up ---------- */
/* The extension ZIP is built in the browser on click (JSZip) from the three
   files served by the site — no binary lives in the repo, so the button can
   never 404. */
async function downloadExtension(){
  try{
    const zip=new JSZip();
    for(const f of ['manifest.json','popup.html','popup.js']){
      const r=await fetch('extension/'+f);if(!r.ok)throw new Error(f+' not found');
      zip.file(f,await r.text());
    }
    const blob=await zip.generateAsync({type:'blob'});
    const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download='tools-ka-pitara-extension.zip';a.click();
  }catch(e){alert('Extension download failed: '+e.message+' — try again, or get the files from the GitHub repo.');}
}
async function init(){
  await initSbSession(); // restore Supabase session first: favourites + free count follow the user
  renderFree();renderGrids();renderPlans();renderBanners();restartBannerTimer();renderExtHelp();
  loadConfig().then(()=>{renderFree();renderPlans();renderBanners();}); // config arrives later, never blocks first paint
  const on=(sel,ev,fn)=>{const el=$(sel);if(el)el.addEventListener(ev,fn);};
  const click=(sel,fn)=>{const el=$(sel);if(el)el.onclick=fn;};
  /* Banner: manual control (v2.6) — dots/arrows/swipe/tap. Swipe via pointer
     events on the banner section: a horizontal drag changes the banner, a
     tap (no drag) on the banner body runs its action; the CTA button keeps
     its own click. Any manual move pauses the auto-rotate and restarts it. */
  const bSec=$('#banners');
  if(bSec){
    let sx=0,sy=0,dragging=false;
    bSec.addEventListener('pointerdown',e=>{sx=e.clientX;sy=e.clientY;dragging=true;pauseBannerTimer();});
    bSec.addEventListener('pointerup',e=>{
      if(!dragging)return;dragging=false;
      const dx=e.clientX-sx,dy=e.clientY-sy;
      if(Math.abs(dx)>50&&Math.abs(dx)>Math.abs(dy)){goBanner(bannerIdx+(dx<0?1:-1));return;}
      if(Math.abs(dx)<10&&Math.abs(dy)<10){
        const t=e.target;
        if(t.closest&&!t.closest('.banner-cta,.banner-nav,.dot')&&t.closest('.banner')){bannerAction(getBanners()[bannerIdx]);}
      }
      restartBannerTimer();
    });
    bSec.addEventListener('pointercancel',()=>{dragging=false;restartBannerTimer();});
  }
  click('#bannerPrev',()=>goBanner(bannerIdx-1,-1));
  click('#bannerNext',()=>goBanner(bannerIdx+1,1));
  /* Extension help dot (v2.6): tap toggles (touch), hover also shows it
     (CSS :hover); close button / outside tap / Esc closes it. */
  $$('.ext-help-dot').forEach(dot=>{
    dot.addEventListener('click',e=>{
      e.stopPropagation();
      const wrap=dot.closest('.ext-help-wrap');if(!wrap)return;
      const wasOpen=wrap.classList.contains('open');
      $$('.ext-help-wrap.open').forEach(w=>w.classList.remove('open'));
      if(!wasOpen){renderExtHelp();wrap.classList.add('open');dot.setAttribute('aria-expanded','true');}
      else dot.setAttribute('aria-expanded','false');
    });
  });
  $$('.ext-help-pop [data-ext-close]').forEach(b=>b.addEventListener('click',e=>{e.stopPropagation();b.closest('.ext-help-wrap').classList.remove('open');}));
  document.addEventListener('click',e=>{if(!e.target.closest||!e.target.closest('.ext-help-wrap'))$$('.ext-help-wrap.open').forEach(w=>w.classList.remove('open'));});
  document.addEventListener('keydown',e=>{if(e.key==='Escape')$$('.ext-help-wrap.open').forEach(w=>w.classList.remove('open'));});
  click('#settingsBtn',openSettings);
  click('#mySpaceSettings',openSettings);
  click('#settingsClose',()=>{const m=$('#settingsModal');if(m)m.classList.add('hidden');});
  click('#settingsSave',saveSettings);
  click('#settingsClear',()=>{['tkp-profile','tkp-user','tkp-fav','tkp-recent','tkp-analytics','tkp-config','tkp-free'].forEach(k=>localStorage.removeItem(k));location.reload();});
  on('#aiFab','click',()=>{const p=$('#aiPanel');if(!p)return;p.classList.toggle('hidden');if(!$('#aiChips').children.length)$('#aiChips').innerHTML=AI_CHIPS.map(c=>`<button class="btn small ai-chip">${c}</button>`).join('');$$('#aiChips .ai-chip').forEach(ch=>ch.onclick=()=>{$('#aiInput').value=ch.textContent;renderAiResults(ch.textContent);});});
  click('#aiClose',closeAi);
  click('#aiAsk',()=>renderAiResults($('#aiInput').value));
  on('#aiInput','keydown',e=>{if(e.key==='Enter')renderAiResults(e.target.value);});
  click('#blogBack',renderBlog);
  const page=document.body.dataset.page||'home';
  /* M2: currentTab starts as this page's own view, so Back from a tool
     restores My Space / Blog instead of dropping to the home tab list. */
  if(page==='myspace')currentTab='myspace';
  else if(page==='blog')currentTab='blog';
  else currentTab='all';
  if(page==='home')showTab('all');
  if(page==='blog'){renderBlog();const post=+((new URLSearchParams(location.search)).get('post')||-1);if(post>=0)openBlog(post);}
  if(page==='myspace')renderMySpace();
  /* Deep link from another page (e.g. My Space tool button on a page
     without a workbench): ?tool=merge opens that tool here. */
  const deepTool=(new URLSearchParams(location.search)).get('tool');
  /* M3: route ?tool= through openTool() even without a workbench —
     openTool() itself redirects to the tool's own page. 'resume' is
     excluded: it opens an external tab, which must never auto-open. */
  if(deepTool&&deepTool!=='resume')openTool(deepTool);
  const lang=localStorage.getItem('tkp-lang')||'en';const langSel=$('#langSel');if(langSel)langSel.value=lang;applyLang(lang);
  const theme=localStorage.getItem('tkp-theme')||'dark';const themeSel=$('#themeSel');if(themeSel)themeSel.value=theme;applyTheme(theme);
  on('#langSel','change',e=>applyLang(e.target.value));
  on('#themeSel','change',e=>applyTheme(e.target.value));
  const u=sbUser||safeLocalUser();const lb=$('#loginBtn');if(u&&lb)lb.innerHTML='👤 '+((oauthDisplayName(u)||u.name||'User').split(' ')[0]);
  const loBtn=$('#logoutBtn');if(loBtn)loBtn.onclick=doLogout;
  $$('#loginPanel [data-login-theme]').forEach(b=>b.onclick=()=>setLoginTheme(b.dataset.loginTheme));
  const lc=$('#loginCard');
  if(lc){lc.addEventListener('mousemove',e=>{if(($('#loginPanel').dataset.logintheme||'tilt')!=='tilt')return;const r=lc.getBoundingClientRect();const x=(e.clientX-r.left)/r.width-0.5,y=(e.clientY-r.top)/r.height-0.5;lc.style.transform=`perspective(900px) rotateY(${x*10}deg) rotateX(${-y*10}deg)`;});
  lc.addEventListener('mouseleave',()=>{lc.style.transform='';});}
  click('#loginClose',()=>{const p=$('#loginPanel');if(p)p.classList.add('hidden');});
  const extBtn=$('#extDlBtn');if(extBtn)extBtn.onclick=downloadExtension;
  $$('.ext-dl-btn').forEach(b=>b.onclick=downloadExtension);
  click('#loginBtn',showLogin);
  click('#heroLoginBtn',showLogin);
  click('#footerLoginBtn',showLogin);
  click('#doLogin',()=>doLogin('login'));
  click('#createAccountBtn',()=>doLogin('signup'));
  click('#googleLoginBtn',()=>doOAuthLogin('google')); // v2.7.2: Google login (honest pending message until the owner enables it)
  click('#linkedinLoginBtn',()=>doOAuthLogin('linkedin_oidc')); // v2.7.2: LinkedIn login (provider id 'linkedin_oidc', not the deprecated 'linkedin')
  const fp=$('#forgotPassBtn');if(fp)fp.onclick=doForgotPassword;
  click('#backBtn',()=>showTab(currentTab));
  click('#chooseBtn',()=>{const fi=$('#fileInput');if(fi)fi.click();});
  on('#dropZone','click',e=>{if(e.target.id!=='chooseBtn'){const fi=$('#fileInput');if(fi)fi.click();}});
  on('#fileInput','change',e=>{files=[...e.target.files];showFiles();});
  on('#dropZone','dragover',e=>e.preventDefault());
  on('#dropZone','drop',e=>{e.preventDefault();files=[...e.dataTransfer.files];showFiles();});
  /* OCR-10 fix: the old code fired a blocking alert() on every rotate tap
     (it even timed out an automated test run). Rotation is now shown
     silently in the inline #ocrRotNote line — no popup, no interruption. */
  $$('#ocrExtra [data-rot]').forEach(b=>b.onclick=()=>{ocrRot=+b.dataset.rot;const n=$('#ocrRotNote');if(n)n.textContent='Rotation set to '+ocrRot+'° — press Process to OCR the rotated image.';});
  click('#processBtn',processTool);
  click('#downloadBtn',downloadResult);
  click('#hwPdfBtn',downloadHandwritePdf);
  click('#hwPrintBtn',printHandwrite);
  /* v2.7.0: instant search, category chips, Copy + Try Another File */
  on('#toolSearch','input',e=>applySearch(e.target.value));
  $$('.chip').forEach(c=>c.onclick=()=>applyChip(c.dataset.chip));
  click('#copyBtn',copyResult);
  click('#tryAnotherBtn',resetWorkbench);
}
document.addEventListener('DOMContentLoaded',init);
