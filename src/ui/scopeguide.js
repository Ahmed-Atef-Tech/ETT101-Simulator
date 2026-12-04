// The oscilloscope guide: the controls students find hardest, shown live on the real scope. Each step points at one
// control, a gesture shows how to work it, and the guide works it itself on a demo signal so the screen is seen to
// change (taller/shorter, up/down, more/fewer waves, left/right, steady/running). The person's own wiring and scope
// settings are put back when the guide closes (src/main.js runScopeGuide).
const A = (en, ar) => ({ en, ar });
// parts of the scope screen, in its 800 x 480 units (src/ui/scope.js drawBars / drawMeas)
const M = { grid: [34, 38, 600, 400], ch1: [34, 451, 126, 20], ch2: [168, 451, 126, 20], time: [302, 451, 110, 20], trig: [418, 451, 122, 20], status: [8, 6, 58, 22], hpos: [244, 6, 130, 22], meas: [36, 410, 330, 24] };

// runs the actions one after another, every ms, round and round; returns the function that stops it
function loop(actions, ms) {
  let k = 0; const id = setInterval(() => { actions[k % actions.length](); k++; }, ms);
  return () => clearInterval(id);
}

export function scopeSteps(scope, probe) { // probe(ch, socket): plugs or unplugs a scope probe
  const st = () => scope.st, ch1 = () => scope.st.ch.CH1;
  const spin = (id, n, fast) => () => scope.spin(id, n, fast), tap = id => () => scope.tap(id), wait = () => { };
  const tidy = (two = false) => { probe('CH2', two ? 'master.DIG2' : null); scope.autoset(); const s = st(); s.menu = null; s.sel = 'CH1'; s.ch.CH2.on = false; s.ch.CH2.pos = 0; s.run = true; scope.hooks.changed(); };
  const base = { view: 'scopeGuide', dock: '#scope', clear: '#scope' };
  return [
    { ...base, title: A('The oscilloscope, step by step', 'راسم الإشارة خطوة بخطوة'),
      text: A('This guide shows the controls you need most, live on the scope. Probe CH1 is now on the 2 kHz sine of the kit (the yellow wave). Watch the screen as each control is worked for you. Your own wiring and settings come back when the guide closes.',
        'هذا الدليل يعرض أهم الأزرار والمقابض مباشرةً على راسم الإشارة. المجسّ CH1 موصّل الآن بإشارة الجيب 2 kHz في الجهاز (الموجة الصفراء). راقب الشاشة وكل مقبض يُدار أمامك. توصيلاتك وإعداداتك ترجع كما كانت عند إغلاق الدليل.'),
      demo: () => { tidy(); } },
    { ...base, target: '#scope canvas', marks: [M.ch1, M.time], title: A('Reading the screen', 'قراءة الشاشة'),
      text: A('The screen is a grid of squares (divisions): 10 across, 8 up. Bottom left (marked) is the volts per square for CH1, and M is the time per square. Height in squares × volts per square = the voltage; width of one wave in squares × time per square = its period.',
        'الشاشة شبكة من المربعات (التقسيمات): 10 أفقياً و8 رأسياً. أسفل اليسار (المعلَّم) قيمة الفولت لكل مربع للقناة CH1، وبجانبها M وهي الزمن لكل مربع. الارتفاع بالمربعات × الفولت لكل مربع = الجهد، وعرض الموجة الواحدة بالمربعات × الزمن لكل مربع = الزمن الدوري.'),
      demo: () => { tidy(); } },
    { ...base, target: '[data-key="auto"]', gesture: 'press', title: A('AUTO: start here', 'زر AUTO: ابدأ من هنا'),
      text: A('Lost the signal, or it is too small, too big or running? Press AUTO. It picks the volts per square, the time per square and the trigger for you. Then fine-tune with the knobs below.',
        'الإشارة اختفت أو صغيرة جداً أو كبيرة جداً أو تجري على الشاشة؟ اضغط AUTO. يختار لك الفولت لكل مربع والزمن لكل مربع والتزامن (Trigger)، ثم اضبط بعدها بالمقابض.'),
      touch: { text: A('Lost the signal, or it is too small, too big or running? Tap AUTO. It picks the volts per square, the time per square and the trigger for you. Then fine-tune with the knobs below.',
        'الإشارة اختفت أو صغيرة جداً أو كبيرة جداً أو تجري على الشاشة؟ اضغط AUTO. يختار لك الفولت لكل مربع والزمن لكل مربع والتزامن (Trigger)، ثم اضبط بعدها بالمقابض.') },
      demo: ({ still }) => { const mess = () => { const c = ch1(), s = st(); c.vd = Math.min(c.vd + 4, scope.vdMax()); c.pos = 2.4; s.td = Math.max(0, s.td - 3); s.hpos = 0; scope.hooks.changed(); };
        mess(); if (still) { setTimeout(tap('auto'), 900); return null; } return loop([tap('auto'), wait, mess], 1500); } },
    { ...base, target: '[data-knob="vscale"]', gesture: 'turn', marks: [M.ch1], title: A('Vertical SCALE (volts per square)', 'مقبض SCALE الرأسي (الفولت لكل مربع)'),
      text: A('Makes the wave look taller or shorter. Turn right: fewer volts per square, so the wave grows; turn left: it shrinks. The value changes bottom left. The signal itself does not change, only how big it is drawn. Aim for a wave about 6 squares high.',
        'يجعل الموجة تبدو أطول أو أقصر. أدِره يميناً: فولت أقل لكل مربع فتكبر الموجة، ويساراً: تصغر. القيمة تتغير أسفل اليسار. الإشارة نفسها لا تتغير، بل حجم رسمها فقط. اجعل الموجة بارتفاع 6 مربعات تقريباً.'),
      touch: { text: A('Makes the wave look taller or shorter: drag round the knob. Clockwise: fewer volts per square, so the wave grows; anticlockwise: it shrinks. The value changes bottom left. Only the drawing changes, not the signal. Aim for about 6 squares high.',
        'يجعل الموجة تبدو أطول أو أقصر: اسحب حول المقبض. مع عقارب الساعة: فولت أقل لكل مربع فتكبر الموجة، وعكسها: تصغر. القيمة تتغير أسفل اليسار. الرسم فقط يتغير لا الإشارة. اجعلها بارتفاع 6 مربعات تقريباً.') },
      demo: ({ still }) => { tidy(); if (still) { setTimeout(spin('vscale', 1), 600); return null; } return loop([spin('vscale', 1), spin('vscale', 1), wait, spin('vscale', -1), spin('vscale', -1), spin('vscale', -1), spin('vscale', -1), wait, spin('vscale', 1), spin('vscale', 1), wait], 750); } },
    { ...base, target: '[data-knob="vpos"]', gesture: 'turn', title: A('Vertical POSITION', 'مقبض POSITION الرأسي'),
      text: A('Moves the wave up or down without changing its size, useful to keep two channels apart. Press the knob (or SET TO ZERO) to bring it back to the middle line.',
        'يحرّك الموجة لأعلى أو لأسفل دون أن يغيّر حجمها، ومفيد لفصل قناتين عن بعض. اضغط على المقبض (أو زر SET TO ZERO) لإرجاعها إلى خط المنتصف.'),
      demo: ({ still }) => { tidy(); const up = spin('vpos', 1, 3), dn = spin('vpos', -1, 3); if (still) { up(); up(); up(); return null; }
        return loop([up, up, up, up, wait, dn, dn, dn, dn, dn, dn, dn, dn, wait, () => { scope.push('vpos'); scope.hooks.changed(); }, wait], 420); } },
    { ...base, target: '[data-knob="tscale"]', gesture: 'turn', marks: [M.time], title: A('Horizontal SCALE (time per square)', 'مقبض SCALE الأفقي (الزمن لكل مربع)'),
      text: A('Shows more or fewer waves. Turn right: less time per square, so the waves spread out (fewer on the screen); turn left: more time per square, more waves. M at the bottom shows the value. Two or three waves are usually easiest to read.',
        'يعرض موجات أكثر أو أقل. أدِره يميناً: زمن أقل لكل مربع فتتمدد الموجات (عدد أقل على الشاشة)، ويساراً: زمن أكبر لكل مربع وموجات أكثر. القيمة M أسفل الشاشة. موجتان أو ثلاث هي الأسهل في القراءة عادةً.'),
      demo: ({ still }) => { tidy(); if (still) { setTimeout(spin('tscale', -1), 600); return null; } return loop([spin('tscale', 1), spin('tscale', 1), wait, spin('tscale', -1), spin('tscale', -1), spin('tscale', -1), spin('tscale', -1), wait, spin('tscale', 1), spin('tscale', 1), wait], 750); } },
    { ...base, target: '[data-knob="hpos"]', gesture: 'turn', marks: [M.hpos], title: A('Horizontal POSITION', 'مقبض POSITION الأفقي'),
      text: A('Slides the picture left or right in time (H Pos at the top). Handy to bring an edge or a peak to the middle. Press the knob to go back to zero.',
        'يزيح الصورة يميناً أو يساراً في الزمن (القيمة H Pos أعلى الشاشة). مفيد لإحضار حافة أو قمة إلى المنتصف. اضغط على المقبض للرجوع إلى الصفر.'),
      demo: ({ still }) => { tidy(); const a = spin('hpos', 1, 3), b = spin('hpos', -1, 3); if (still) { a(); a(); return null; }
        return loop([a, a, a, a, wait, b, b, b, b, b, b, b, b, wait, () => { scope.push('hpos'); scope.hooks.changed(); }, wait], 420); } },
    { ...base, target: '[data-knob="level"]', gesture: 'turn', marks: [M.trig, M.status], title: A('Trigger LEVEL: a steady picture', 'مقبض LEVEL: صورة ثابتة'),
      text: A('The trigger starts each sweep at the same point of the wave, so the picture stands still (Trig\'d, top left). If the level line goes above or below the wave, nothing triggers and the wave runs across the screen. Keep the level inside the wave; press the knob to put it in the middle (50 %).',
        'التزامن (Trigger) يبدأ كل مسح من النقطة نفسها في الموجة فتثبت الصورة (تظهر Trig\'d أعلى اليسار). إذا خرج خط المستوى فوق الموجة أو تحتها لا يحدث تزامن وتجري الموجة على الشاشة. أبقِ المستوى داخل الموجة، واضغط على المقبض لوضعه في المنتصف (50 %).'),
      demo: ({ still }) => { tidy(); const up = spin('level', 1, 3); if (still) { scope.push('level'); return null; }
        return loop([up, up, up, up, up, up, up, up, up, up, wait, wait, wait, wait, () => { scope.push('level'); scope.levelShow = performance.now(); scope.hooks.changed(); }, wait, wait, wait], 330); } },
    { ...base, target: '[data-key="CH2"]', gesture: 'press', marks: [M.ch1, M.ch2], title: A('CH1 and CH2 keys', 'زرّا CH1 و CH2'),
      text: A('Press CH2 to show channel 2 (blue; here on a square wave). The knobs then work on the channel you pressed last. Press it again to hide it. Its menu (keys F1 to F5) sets coupling (DC shows the whole signal, AC hides its DC part) and the probe ×1 / ×10.',
        'اضغط CH2 لإظهار القناة 2 (باللون الأزرق؛ موصّلة هنا بموجة مربعة). المقابض تعمل بعدها على القناة التي ضغطتها آخر مرة. اضغطه مرة أخرى لإخفائها. قائمته (الأزرار F1 إلى F5) تضبط الاقتران (DC يعرض الإشارة كلها، وAC يخفي مركّبتها المستمرة) والمجسّ ×1 / ×10.'),
      demo: ({ still }) => { tidy(true); if (still) { scope.tap('CH2'); return null; }
        return loop([tap('CH2'), wait, wait, spin('vpos', -1, 3), spin('vpos', -1, 3), spin('vpos', -1, 3), wait, wait, tap('CH2'), () => { st().ch.CH2.pos = 0; st().sel = 'CH1'; scope.hooks.changed(); }, wait], 700); } },
    { ...base, target: '[data-key="MEASURE"]', gesture: 'press', marks: [M.meas], title: A('MEASURE: let the scope count', 'زر MEASURE: دع الجهاز يقيس'),
      text: A('The readings at the bottom of the screen (Pk-Pk, Freq) are measured for you. MEASURE chooses which ones to show, with F1 to F5. Use them to check what you counted on the grid.',
        'القراءات أسفل الشاشة (Pk-Pk والتردد Freq) يقيسها الجهاز لك. زر MEASURE يختار أيّها يظهر بالأزرار F1 إلى F5. استخدمها للتأكد مما حسبته من المربعات.'),
      demo: ({ still }) => { tidy(); if (still) return null; return loop([tap('MEASURE'), wait, wait, wait, tap('MEASURE'), wait], 900); } },
    { ...base, target: '[data-key="run"]', gesture: 'press', marks: [M.status], title: A('RUN/STOP: freeze the picture', 'زر RUN/STOP: تجميد الصورة'),
      text: A('Stops the screen (Stop, in red) so you can read or draw the wave calmly; press again to run. Handy for the lab sheet and the exam.',
        'يوقف الشاشة (تظهر Stop باللون الأحمر) لتقرأ الموجة أو ترسمها بهدوء، واضغطه مرة أخرى للتشغيل. مفيد لورقة التجربة وللامتحان.'),
      demo: ({ still }) => { tidy(); if (still) return null; return loop([tap('run'), wait, wait, tap('run'), wait], 900); } },
    { ...base, title: A('A quick recipe', 'خطوات سريعة'),
      text: A('1. Connect the probe and press AUTO. 2. Vertical SCALE until the wave is about 6 squares high. 3. Horizontal SCALE until you see 2 or 3 waves. 4. If it runs, bring the trigger LEVEL inside the wave. 5. Read the values, or RUN/STOP to freeze. You can open this guide again from Settings.',
        '1. صِل المجسّ واضغط AUTO. 2. أدِر SCALE الرأسي حتى يصبح ارتفاع الموجة 6 مربعات تقريباً. 3. أدِر SCALE الأفقي حتى ترى موجتين أو ثلاثاً. 4. إذا كانت الموجة تجري، أدخل خط LEVEL داخلها. 5. اقرأ القيم، أو اضغط RUN/STOP لتجميد الصورة. يمكنك فتح هذا الدليل مرة أخرى من الإعدادات.'),
      demo: () => { tidy(); } },
  ];
}
