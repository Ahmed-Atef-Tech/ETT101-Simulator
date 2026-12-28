// UI strings. English is the default; Arabic switches the whole interface to right-to-left.
const STR = {
  en: {
    appName: 'Telecoms-Trainer 101', appSub: 'unofficial simulator', beta: 'Beta', betaHint: 'Preliminary version: may not match the real kit 100%. Free, for students only.', about: 'About this simulator',
    guidance: 'Guidance', modeHint: 'Guidance shows the info buttons, socket names with live readings, and knob values. Turn it off to practise like the real lab exam.',
    library: 'Load experiment', libHint: 'Ready-made experiments from the lab books, with the page of each one. One click wires the kit and sets the scope.',
    reference: 'Reference', refHint: 'The model reference: every module’s equation and numbers, and where each number comes from.',
    libTitle: 'Ready-made experiments', libTab_t1: 'Term 1', libTab_t2: 'Term 2', libTab_x: 'Extra', libSearch: 'Search', libLoad: 'Load', libExp: 'Exp', libPart: 'Part',
    libSheet: 'Step-by-step sheet', libReplace: 'Loading an experiment replaces the leads and settings on the kit now. Continue?',
    libBookNote: 'Page numbers are the numbers printed on the page. In the PDF file the page is 2 higher (cover and contents come first).',
    libEmonaNote: 'Experiments from the Emona manuals that are not in the course books. The page is the one printed on the page (experiment-page); “PDF” is the page in the PDF file.',
    libAdapted: 'Note: the DATEx book uses the NI ELVIS function generator; in this setup the VCO does that job.', libNone: 'No experiment matches your search.',
    refTitle: 'Model reference', refIntro: 'What the simulator is built on: each module’s equation and values, where every number comes from, what still needs measuring on the real kit, and the checks against the lab books.',
    bug: 'Report or suggest', bugHint: 'Report a problem or suggest a new feature: it goes to the developer on WhatsApp.', bugTitle: 'Report a bug', ideaTitle: 'Suggest a feature', bugKindBug: 'Problem', bugKindIdea: 'Suggestion',
    ideaWhat: 'What would you like added or improved?', ideaWhy: 'How would it help you? (optional)', ideaEmpty: 'Write your suggestion first.', ideaOpened: 'WhatsApp opened with your suggestion',
    bugWhat: 'What went wrong?', bugSteps: 'What were you doing just before it? (optional)', bugAttach: 'Include the app version, the device and the current wiring (helps find the problem)',
    bugSend: 'Send on WhatsApp', bugNote: 'WhatsApp opens with your report written out; press Send there. You can attach a screenshot in WhatsApp.', bugEmpty: 'Write what went wrong first.', bugOpened: 'WhatsApp opened with your report', bugBlocked: 'WhatsApp didn’t open here (this window blocks new windows). Open the link, or copy the report and send it on WhatsApp to', bugOpenLink: 'Open WhatsApp', bugCopy: 'Copy report', bugCopied: 'Report copied',
    experiments: 'Lab sheets', viewKit: 'Kit', viewBoth: 'Both', viewScope: 'Scope', recentre: 'Centre the view (brings the kit back after zooming or dragging away)',
    leads: 'Lead colour', settings: 'Settings',
    language: 'Language', sound: 'Headphone sound', on: 'On', off: 'Off',
    fullScreen: 'Full screen', fsIOS: 'Full screen on iPhone: Safari does not allow it for websites. Tap Share, then "Add to Home Screen", and open it from there: it fills the whole screen.',
    shareSetup: 'Share as a link…', openLink: 'Open a shared link…', shareTitle: 'ETT-101 setup', shareText: 'Open this setup in the ETT-101 simulator:',
    linkCopied: 'Link copied. Paste it in WhatsApp or anywhere.', shareEmpty: 'Nothing to share yet: connect some leads first.',
    sharedReplace: 'Open the shared setup? It replaces the leads on the kit now (Undo brings them back).', sharedOpened: 'Shared setup opened', sharedBad: 'This link is not complete or is from a newer version. Ask for the link again.',
    openLinkText: 'Paste a link that was made with "Share as a link".', linkLabel: 'Link', openLinkGo: 'Open setup', linkNotShare: 'This is not a setup link. It should contain #s=',
    undoHint: 'Undo (Ctrl+Z)', redoHint: 'Redo (Ctrl+Y)', nothingUndo: 'Nothing to undo', nothingRedo: 'Nothing to redo',
    checkWiring: 'Check my wiring', wiringOk: '✓ Your wiring matches this step', wiringProblems: '{n} to fix', hide: 'Hide',
    wiringPartial: 'This step lists only its new connections, so leads from earlier steps are not checked here.',
    saveSetup: 'Save setup…', openSetup: 'Open setup…', clearLeads: 'Remove all leads', resetAll: 'Reset everything', confirmReset: 'Put everything back as it is when the program first opens? This removes every lead and probe, sets every knob and switch on the kit to its start value, and resets every oscilloscope setting. (Ctrl+Z brings back the leads and the knobs, not the oscilloscope settings.)', resetDone: 'Everything is back to its start values', newsFrom: 'A message from the developer', newsTitle: 'New message', newsOk: 'Got it', newsOpen: 'Open the link', help: 'How to use', scopeHelp: 'Oscilloscope help', zoomHint: 'Ctrl + mouse wheel zooms at the cursor. Drag the empty bench to move around; the centre button brings everything back. Keys 1, 2 and 3 switch views, F is full screen.',
    confirmClear: 'Remove every lead and probe from the kit?', badFile: 'This file is not a saved setup.', savedImage: 'Scope picture saved', savedSetup: 'Setup saved',
    guideTitle: 'Lab sheet', chooseExp: 'Choose an experiment', back: 'All experiments', prev: 'Previous', next: 'Next', showWiring: 'Show the wiring', step: 'Step', of: 'of', watch: 'Watch the video',
    videoSoon: 'Video coming soon', close: 'Close', spec: 'Specifications', use: 'Use',
    zoomHintTouch: 'Pinch with two fingers to zoom, drag the empty bench to move. Hold a socket to connect it to CH1 or CH2; hold a lead for its menu, tap it twice to remove it.',
    rotateTitle: 'Turn your phone sideways', rotateText: 'The kit and the oscilloscope need a wide screen, so the simulator works best in landscape.', rotateGo: 'Continue anyway', rotateBar: 'Turn the phone to show the tools', rotateFull: 'Full screen, sideways', rotateManual: 'Turn your phone sideways (if the screen does not turn, switch off rotation lock).',
    probeTo: 'Connect to {ch}', probeOff: 'Disconnect {ch}', leadToOther: 'Lead to another socket…', probeToSocket: 'Connect to a socket…',
    tapOtherEnd: 'Tap the socket to connect it to', tapSocketForProbe: 'Tap the socket for this probe', cancel: 'Cancel', connected: 'Connected',
    updCheck: 'Check for updates', updChecking: 'Looking for a new version…', updLatest: 'You have the latest version ({v}).', updNew: 'A new version is available: {n}. You have {v}.',
    updWebGo: 'Update now', updWebNote: 'The page reloads with the new version; your wiring stays as it is.', updDownloading: 'It is downloading now. When it is ready you will be asked to restart, or it installs by itself when you close the program.',
    updReady: 'Version {n} has been downloaded and is ready.', updRestart: 'Restart now', updMacNote: 'Download the new version from the download page and drag it to Applications in place of the old one.', updOpenPage: 'Open the download page',
    updOffline: 'Could not check: there is no connection. Check your internet and try again.', updAgain: 'Try again',
    ask: 'Ask', askHint: 'Ask about something: WhatsApp opens with a first line written for you, saying which version you have.', askMsg: 'Hello, I am contacting you about ETT-101 Simulator, version {v}.', askBlocked: 'WhatsApp did not open here. Send your question on WhatsApp to +20 101 987 6314',
    rateMi: 'Rate the program', rateTitle: 'How do you find the simulator?', rateLead: 'Your rating helps make it better, and it takes only a few seconds.', rateStar: '{n} of 5',
    rateLow: 'What should we improve? (optional)', rateHigh: 'Anything you would like to add? (optional)', rateSend: 'Send the rating', ratePick: 'Choose the number of stars first.',
    rateLater: 'Later', rateNever: 'No, thanks', rateNote: 'Your rating is sent straight from the program, without your name or email.', rateThanks: 'Thank you! Your rating was sent', rateSending: 'Sending…', rateFail: 'Could not send: check your internet and try again.',
    tourSkip: 'Skip', tourNext: 'Next', tourBack: 'Back', tourDone: 'Start', tourAgain: 'Show the welcome guide', scopeGuide: 'Oscilloscope guide (step by step)', sgDone: 'Finish', sgOfferT: 'New to the oscilloscope?', sgOfferP: 'A short guide shows its main knobs and keys live on a demo signal. Your wiring comes back afterwards.', sgOfferGo: 'Start the guide',
    connections: 'Connections', bookSteps: 'The numbers are the step numbers in the book.',
    input: 'Input', output: 'Output', ground: 'Ground', analog: 'analog (round)', digital: 'digital (square)', notConnected: 'Nothing connected', shorted: 'Two outputs are connected together',
    leadTip: 'Drag to move it out of the way, click to highlight (then Delete removes it), double-click to remove, right-click for colour', removeLead: 'Remove lead',
    probeTip: 'Drag to move it out of the way, click to highlight (then Delete removes it), double-click to remove', removeProbe: 'Remove probe', resetShape: 'Reset shape',
    hpOff: 'Headphones unplugged. Click the headphone socket on the BUFFER to plug them in.', hpOffTouch: 'Headphones unplugged. Tap the headphone socket on the BUFFER to plug them in.', hpOn: 'Headphones plugged in. Sound plays through the computer speakers.', hpMuted: 'Headphones plugged in, sound is off in Settings.',
    hpUnplug: 'Click to unplug the headphones',
    colors: { red: 'Red', black: 'Black', yellow: 'Yellow', blue: 'Blue', green: 'Green' },
  },
  ar: {
    appName: 'Telecoms-Trainer 101', appSub: 'محاكي غير رسمي', beta: 'نسخة أولية', betaHint: 'نسخة أولية: قد لا تطابق الجهاز الحقيقي بنسبة 100%. مجانية ومخصّصة للطلاب فقط.', about: 'عن البرنامج',
    guidance: 'الإرشادات', modeHint: 'تُظهر الإرشادات أزرار المعلومات (i) وأسماء المقابس مع قراءاتها اللحظية وقيم المقابض. أوقفها لتتدرّب كما في امتحان المعمل.',
    library: 'تحميل تجربة', libHint: 'تجارب جاهزة من كتب المعمل مع رقم صفحة كل تجربة. بنقرة واحدة تُوصَّل الأسلاك ويُضبط راسم الإشارة.',
    reference: 'المرجع', refHint: 'مرجع النموذج: معادلة كل وحدة وقيمها، ومصدر كل رقم.',
    libTitle: 'تجارب جاهزة', libTab_t1: 'الترم الأول', libTab_t2: 'الترم الثاني', libTab_x: 'إضافية', libSearch: 'بحث', libLoad: 'تحميل', libExp: 'التجربة', libPart: 'الجزء',
    libSheet: 'ورقة التجربة خطوة بخطوة', libReplace: 'تحميل التجربة يزيل الأسلاك والإعدادات الموجودة الآن على الجهاز. هل تريد المتابعة؟',
    libBookNote: 'رقم الصفحة هو الرقم المطبوع على الصفحة نفسها. في ملف PDF يزيد رقم الصفحة بمقدار 2 (لأن الغلاف والفهرس يأتيان أولاً).',
    libEmonaNote: 'تجارب من كتب Emona غير موجودة في كتب المقرر. الصفحة هي المطبوعة على الصفحة (رقم التجربة-رقم الصفحة)، و“PDF” هو رقم الصفحة في ملف PDF.',
    libAdapted: 'ملاحظة: يستخدم كتاب DATEx مولّد الدوال في NI ELVIS، وفي هذا الإعداد يقوم VCO بهذا الدور.', libNone: 'لا توجد تجربة تطابق البحث.',
    refTitle: 'مرجع النموذج', refIntro: 'ما بُني عليه المحاكي: معادلة كل وحدة وقيمها، ومصدر كل رقم، وما زال يحتاج إلى قياس على الجهاز الحقيقي، والاختبارات المقارنة بكتب المعمل. المرجع مكتوب بالإنجليزية لتبقى المصطلحات كما في الكتب.',
    bug: 'مشكلة أو اقتراح', bugHint: 'أبلِغ عن مشكلة أو اقترح ميزة جديدة: تصل الرسالة إلى المطوّر عبر واتساب.', bugTitle: 'الإبلاغ عن مشكلة', ideaTitle: 'اقتراح ميزة', bugKindBug: 'مشكلة', bugKindIdea: 'اقتراح',
    ideaWhat: 'ما الذي تريد إضافته أو تحسينه؟', ideaWhy: 'كيف سيساعدك ذلك؟ (اختياري)', ideaEmpty: 'اكتب اقتراحك أولاً.', ideaOpened: 'فُتح واتساب ومعه اقتراحك',
    bugWhat: 'ما المشكلة؟', bugSteps: 'ماذا كنت تفعل قبل حدوثها؟ (اختياري)', bugAttach: 'أرفق رقم النسخة ونوع الجهاز والتوصيلات الحالية (يساعد ذلك في إيجاد المشكلة)',
    bugSend: 'أرسل عبر واتساب', bugNote: 'سيفتح واتساب والرسالة مكتوبة، فاضغط إرسال هناك. ويمكنك إرفاق صورة للشاشة في واتساب.', bugEmpty: 'اكتب المشكلة أولاً.', bugOpened: 'فُتح واتساب ومعه البلاغ', bugBlocked: 'لم يُفتح واتساب هنا (هذه النافذة تمنع فتح نوافذ جديدة). افتح الرابط، أو انسخ البلاغ وأرسله عبر واتساب إلى الرقم', bugOpenLink: 'افتح واتساب', bugCopy: 'انسخ البلاغ', bugCopied: 'نُسخ البلاغ',
    experiments: 'أوراق التجارب', viewKit: 'الجهاز', viewBoth: 'كلاهما', viewScope: 'راسم الإشارة', recentre: 'توسيط العرض (يعيد الجهاز إلى منتصف الشاشة بعد التكبير أو السحب بعيداً)',
    leads: 'لون السلك', settings: 'الإعدادات',
    language: 'اللغة', sound: 'صوت السماعة', on: 'تشغيل', off: 'إيقاف',
    fullScreen: 'ملء الشاشة', fsIOS: 'ملء الشاشة على آيفون: متصفح Safari لا يسمح به للمواقع. اضغط زر المشاركة ثم «إضافة إلى الشاشة الرئيسية»، وافتحه من هناك فيملأ الشاشة كلها.',
    shareSetup: 'مشاركة كرابط…', openLink: 'فتح رابط مُشارَك…', shareTitle: 'توصيلات ETT-101', shareText: 'افتح هذه التوصيلات في محاكي ETT-101:',
    linkCopied: 'تم نسخ الرابط. الصقه في واتساب أو في أي مكان.', shareEmpty: 'لا يوجد شيء للمشاركة بعد: صِل بعض الأسلاك أولاً.',
    sharedReplace: 'هل تفتح التوصيلات المُشارَكة؟ ستحل محل الأسلاك الموجودة الآن (وزر التراجع يعيدها).', sharedOpened: 'تم فتح التوصيلات المُشارَكة', sharedBad: 'هذا الرابط غير مكتمل أو من إصدار أحدث. اطلب الرابط مرة أخرى.',
    openLinkText: 'الصق رابطاً تم إنشاؤه من «مشاركة كرابط».', linkLabel: 'الرابط', openLinkGo: 'فتح التوصيلات', linkNotShare: 'هذا ليس رابط توصيلات. يجب أن يحتوي على ‎#s=',
    undoHint: 'تراجع (Ctrl+Z)', redoHint: 'إعادة (Ctrl+Y)', nothingUndo: 'لا يوجد ما يمكن التراجع عنه', nothingRedo: 'لا يوجد ما يمكن إعادته',
    checkWiring: 'افحص توصيلي', wiringOk: '✓ توصيلك مطابق لهذه الخطوة', wiringProblems: 'يجب إصلاح {n}', hide: 'إخفاء',
    wiringPartial: 'هذه الخطوة تذكر توصيلاتها الجديدة فقط، لذلك لا تُفحص هنا أسلاك الخطوات السابقة.',
    saveSetup: 'حفظ التوصيلات…', openSetup: 'فتح توصيلات…', clearLeads: 'إزالة كل الأسلاك', resetAll: 'إعادة ضبط كل شيء', confirmReset: 'هل تريد إرجاع كل شيء كما يكون عند أول فتح للبرنامج؟ ستُزال كل الأسلاك والمجسّات، وترجع كل مقابض الجهاز ومفاتيحه إلى قيمها الأولى، وتُعاد كل إعدادات راسم الإشارة. (‏Ctrl+Z يعيد الأسلاك والمقابض، لكن لا يعيد إعدادات راسم الإشارة.)', resetDone: 'رجع كل شيء إلى قيمه الأولى', newsFrom: 'رسالة من مطوّر البرنامج', newsTitle: 'رسالة جديدة', newsOk: 'تمام', newsOpen: 'افتح الرابط', help: 'طريقة الاستخدام', scopeHelp: 'مساعدة راسم الإشارة', zoomHint: 'Ctrl مع عجلة الفأرة للتكبير عند المؤشر. اسحب في المساحة الفارغة للتحرّك، وزر التوسيط يعيد كل شيء إلى مكانه. المفاتيح 1 و 2 و 3 تبدّل طريقة العرض، والمفتاح F لملء الشاشة.',
    confirmClear: 'هل تريد إزالة كل الأسلاك والمجسّات (probes) من الجهاز؟', badFile: 'هذا الملف ليس ملف توصيلات محفوظاً.', savedImage: 'حُفظت صورة الشاشة', savedSetup: 'حُفظت التوصيلات',
    guideTitle: 'ورقة التجربة', chooseExp: 'اختر تجربة', back: 'كل التجارب', prev: 'السابق', next: 'التالي', showWiring: 'إظهار التوصيل', step: 'الخطوة', of: 'من', watch: 'شاهد الفيديو',
    videoSoon: 'الفيديو قريباً', close: 'إغلاق', spec: 'المواصفات', use: 'الاستخدام',
    zoomHintTouch: 'كبّر بإصبعين، واسحب في المكان الفارغ للتحرّك. اضغط مطوّلاً على مقبس لتوصيله بـ CH1 أو CH2، واضغط مطوّلاً على السلك لقائمته، ومرتين لإزالته.',
    rotateTitle: 'أدِر هاتفك بالعرض', rotateText: 'يحتاج الجهاز وراسم الإشارة إلى شاشة عريضة، لذلك يعمل المحاكي بشكل أفضل والهاتف بالعرض.', rotateGo: 'متابعة على أي حال', rotateBar: 'اقلب الهاتف لإظهار الأدوات', rotateFull: 'ملء الشاشة بالعرض', rotateManual: 'أدِر هاتفك بالعرض (وإذا لم تدُر الشاشة فأوقف قفل التدوير).',
    probeTo: 'توصيل بـ {ch}', probeOff: 'فصل {ch}', leadToOther: 'سلك إلى مقبس آخر…', probeToSocket: 'توصيل بمقبس…',
    tapOtherEnd: 'اضغط على المقبس الذي تريد التوصيل به', tapSocketForProbe: 'اضغط على المقبس لهذا المجسّ', cancel: 'إلغاء', connected: 'تم التوصيل',
    updCheck: 'التحقق من التحديثات', updChecking: 'جارٍ البحث عن نسخة جديدة…', updLatest: 'لديك أحدث نسخة ({v}).', updNew: 'توجد نسخة جديدة: {n}. نسختك الحالية {v}.',
    updWebGo: 'حدّث الآن', updWebNote: 'ستُعاد الصفحة بالنسخة الجديدة، وتبقى توصيلاتك كما هي.', updDownloading: 'يجري تنزيلها الآن. وعندما تجهز سيُطلب منك إعادة التشغيل، أو تُثبَّت وحدها عند إغلاق البرنامج.',
    updReady: 'نُزّلت النسخة {n} وهي جاهزة.', updRestart: 'أعد التشغيل الآن', updMacNote: 'نزّل النسخة الجديدة من صفحة التحميل، واسحبها إلى Applications مكان النسخة القديمة.', updOpenPage: 'افتح صفحة التحميل',
    updOffline: 'تعذّر التحقق: لا يوجد اتصال. تأكد من الإنترنت ثم حاول مرة أخرى.', updAgain: 'حاول مرة أخرى',
    ask: 'اسأل', askHint: 'اسأل عن أي شيء: يفتح واتساب ومعه سطر البداية مكتوباً، وفيه رقم نسختك.', askMsg: 'مرحباً، بكلمك بخصوص برنامج ETT-101 Simulator، النسخة {v}.', askBlocked: 'لم يُفتح واتساب هنا. أرسل سؤالك عبر واتساب إلى الرقم 6314 987 101 20+',
    rateMi: 'قيّم البرنامج', rateTitle: 'ما رأيك في البرنامج؟', rateLead: 'تقييمك يساعد على تحسينه، ولن يأخذ منك إلا ثواني.', rateStar: '{n} من 5',
    rateLow: 'ما الذي نحسّنه؟ (اختياري)', rateHigh: 'هل تودّ إضافة شيء؟ (اختياري)', rateSend: 'أرسل التقييم', ratePick: 'اختر عدد النجوم أولاً.',
    rateLater: 'لاحقاً', rateNever: 'لا، شكراً', rateNote: 'يُرسَل تقييمك مباشرةً من البرنامج، من غير اسمك أو بريدك الإلكتروني.', rateThanks: 'شكراً لك! وصل تقييمك', rateSending: 'جارٍ الإرسال…', rateFail: 'تعذّر الإرسال: تأكد من الإنترنت ثم حاول مرة أخرى.',
    tourSkip: 'تخطٍّ', tourNext: 'التالي', tourBack: 'السابق', tourDone: 'ابدأ', tourAgain: 'عرض الدليل التعريفي', scopeGuide: 'دليل راسم الإشارة (خطوة بخطوة)', sgDone: 'إنهاء', sgOfferT: 'أول مرة تستخدم راسم الإشارة؟', sgOfferP: 'دليل قصير يعرض أهم مقابضه وأزراره مباشرةً على إشارة تجريبية، وترجع توصيلاتك بعده كما كانت.', sgOfferGo: 'ابدأ الدليل',
    connections: 'التوصيلات', bookSteps: 'الأرقام هي أرقام الخطوات في الكتاب.',
    input: 'مدخل', output: 'مخرج', ground: 'أرضي', analog: 'تماثلي (دائري)', digital: 'رقمي (مربع)', notConnected: 'غير موصول بشيء', shorted: 'يوجد مخرجان موصولان معاً',
    leadTip: 'اسحبه لإبعاده عن الطريق، وانقر لتمييزه (ثم يزيله زر Delete)، وانقر مرتين لإزالته، وانقر بالزر الأيمن لتغيير لونه', removeLead: 'إزالة السلك',
    probeTip: 'اسحبه لإبعاده عن الطريق، وانقر لتمييزه (ثم يزيله زر Delete)، وانقر مرتين لإزالته', removeProbe: 'إزالة المجسّ', resetShape: 'إعادة الشكل الأصلي',
    hpOff: 'السماعة غير موصولة. انقر على مقبس السماعة في BUFFER لتوصيلها.', hpOffTouch: 'السماعة غير موصولة. اضغط على مقبس السماعة في BUFFER لتوصيلها.', hpOn: 'السماعة موصولة، والصوت يخرج من سماعات الجهاز.', hpMuted: 'السماعة موصولة، والصوت مُوقَف من الإعدادات.',
    hpUnplug: 'انقر لفصل السماعة',
    colors: { red: 'أحمر', black: 'أسود', yellow: 'أصفر', blue: 'أزرق', green: 'أخضر' },
  },
};
let lang = 'en';
try { const v = localStorage.getItem('ett.lang'); if (v === 'ar' || v === 'en') lang = v; } catch (e) { }
export const getLang = () => lang;
export function setLang(l) { lang = l; try { localStorage.setItem('ett.lang', l); } catch (e) { } document.documentElement.lang = l; document.documentElement.dir = l === 'ar' ? 'rtl' : 'ltr'; }
export const t = k => STR[lang][k] ?? STR.en[k] ?? k;
export const tr = o => (o && typeof o === 'object') ? (o[lang] ?? o.en) : o;

// Arabic text with Latin words in it (module names, units, values): each Latin run goes in an LTR <bdi>, so it keeps its
// own order and doesn't scramble the sentence around it. English is returned as it is.
const RUN = /(?:[+±−-](?=\d))?[A-Za-z0-9µ](?:[A-Za-z0-9µ°±×%&+.\/:'=()\-–−]|\s(?=[A-Za-z0-9µ°±×%&+=()\/\-–−]))*/g;
function balance(r) {
  let s = r;
  for (;;) {
    const o = (s.match(/\(/g) || []).length, c = (s.match(/\)/g) || []).length;
    if (/[\s.:]$/.test(s)) s = s.slice(0, -1);
    else if ((c > o && s.endsWith(')')) || (o > c && s.endsWith('('))) s = s.slice(0, -1);
    else return s;
  }
}
export function bidi(text) {
  if (lang !== 'ar' || typeof text !== 'string') return text;
  return text.replace(RUN, r => { const k = balance(r); return `<bdi dir="ltr">${k}</bdi>${r.slice(k.length)}`; });
}
export const trb = o => bidi(tr(o));
