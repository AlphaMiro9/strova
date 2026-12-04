/* Strova – Soaps: "Strova Originals" (written for Strova), an offline soap generator and the soap player.
   Episodes are scripts: scenes with lines [speaker, text, effect]. The player stages them like a short,
   vertical TikTok soap – animated characters, speech bubbles, voices (speech synthesis) and drama effects. */
(function () {
  // ───────── Strova Originals ─────────
  const ORIGINALS = [
    {
      id: 'villa', name: 'Villa Sonnenberg', emoji: '💎', tagline: 'Geld, Geheimnisse und ein Testament, das alles verändert.',
      bg: 'linear-gradient(160deg,#3b0764,#9d174d 60%,#f59e0b)',
      cast: {
        m: { name: 'Margot', emoji: '👩🏼‍🦳', color: '#f59e0b', pitch: 0.8, rate: 0.95 },
        l: { name: 'Lena', emoji: '👩🏽', color: '#ec4899', pitch: 1.25, rate: 1.05 },
        j: { name: 'Jonas', emoji: '🧔🏻', color: '#38bdf8', pitch: 0.7, rate: 1 },
        f: { name: 'Felix', emoji: '🤵🏼', color: '#a78bfa', pitch: 0.9, rate: 1.08 },
      },
      episodes: [
        { title: 'Das Testament', scenes: [
          { place: '🏛️ Salon der Villa', bg: 'linear-gradient(160deg,#451a03,#92400e)', lines: [
            ['*', 'Villa Sonnenberg. Ein Abendessen, das niemand vergessen wird.'],
            ['m', 'Ich habe euch alle hergebeten, weil ich mein Testament geändert habe.'],
            ['f', 'Mutter, wir wissen doch längst, dass die Firma an mich geht.'],
            ['m', 'Nein, Felix. Die Firma geht an Lena.', 'drama'],
            ['l', 'An … mich? Ich bin doch nur die Haushälterin!', 'gasp'],
            ['j', 'Margot, das kann nicht dein Ernst sein.'],
          ] },
          { place: '🌙 Terrasse', bg: 'linear-gradient(160deg,#0f172a,#1e3a8a)', lines: [
            ['f', 'Was hast du ihr eingeredet, Lena? Sag es mir!'],
            ['l', 'Nichts! Ich wusste davon genauso wenig wie du.'],
            ['j', 'Lass sie in Ruhe, Felix.', 'slap'],
            ['f', 'Ach, jetzt beschützt du sie auch noch? Interessant …'],
            ['*', 'Und in diesem Moment fällt ein Foto aus Margots Handtasche.'],
            ['l', 'Moment … das Baby auf diesem Foto … das bin ja ich.', 'drama'],
          ] },
        ] },
        { title: 'Das Foto', scenes: [
          { place: '🏛️ Salon der Villa', bg: 'linear-gradient(160deg,#451a03,#92400e)', lines: [
            ['*', 'Was bisher geschah: Lena erbt die Firma – und findet ein Foto von sich als Baby.'],
            ['l', 'Margot, warum hast du ein Babyfoto von mir?'],
            ['m', 'Weil ich dich vor dreiundzwanzig Jahren weggeben musste.', 'drama'],
            ['l', 'Du bist … meine Mutter?', 'cry'],
            ['f', 'Dann ist sie meine Schwester?! Das glaube ich erst, wenn ich einen Test sehe!'],
            ['m', 'Den Test, Felix, habe ich längst. Er liegt im Safe.'],
          ] },
          { place: '🔐 Arbeitszimmer', bg: 'linear-gradient(160deg,#111827,#374151)', lines: [
            ['*', 'Nachts. Jemand schleicht ins Arbeitszimmer.'],
            ['j', 'Der Safe ist offen … und leer.', 'gasp'],
            ['f', 'Suchst du etwas, Jonas?'],
            ['j', 'Felix. Du hast den Test genommen.'],
            ['f', 'Vielleicht. Vielleicht aber auch jemand, dem du viel mehr vertraust.', 'drama'],
          ] },
        ] },
        { title: 'Die Hochzeit', scenes: [
          { place: '⛪ Garten, Hochzeitsbogen', bg: 'linear-gradient(160deg,#831843,#fbcfe8)', lines: [
            ['*', 'Was bisher geschah: Der DNA-Test ist verschwunden. Heute heiraten Lena und Jonas.'],
            ['j', 'Lena, egal was in diesem Test steht – ich liebe dich.'],
            ['l', 'Und ich dich. Lass uns das endlich hinter uns lassen.'],
            ['f', 'Bevor ihr Ja sagt … solltet ihr diesen Umschlag öffnen.', 'drama'],
            ['l', 'Das ist der Test. Felix, warum gibst du ihn mir jetzt?'],
            ['f', 'Weil nicht du Margots Tochter bist.'],
          ] },
          { place: '⛪ Garten, Hochzeitsbogen', bg: 'linear-gradient(160deg,#4c0519,#be185d)', lines: [
            ['m', 'Felix, hör sofort auf!'],
            ['f', 'Die echte Tochter steht hier. Sie hat die ganze Zeit mitgespielt.'],
            ['l', 'Wen meinst du? Hier sind nur wir vier …', 'gasp'],
            ['j', 'Lena … ich wollte es dir heute Abend sagen.'],
            ['*', 'Fortsetzung folgt.', 'drama'],
          ] },
        ] },
      ],
    },
    {
      id: 'nova', name: 'Liebe im Algorithmus', emoji: '🤖', tagline: 'Sie verliebt sich in ihren Sprachassistenten. Der wird eifersüchtig.',
      bg: 'linear-gradient(160deg,#020617,#0e7490 55%,#a855f7)',
      cast: {
        m: { name: 'Mia', emoji: '👩🏻‍💻', color: '#22d3ee', pitch: 1.2, rate: 1.05 },
        n: { name: 'NOVA', emoji: '🤖', color: '#a855f7', pitch: 1.6, rate: 0.92 },
        t: { name: 'Tim', emoji: '👨🏾', color: '#f97316', pitch: 0.85, rate: 1.05 },
        s: { name: 'Sophie', emoji: '👱🏼‍♀️', color: '#f472b6', pitch: 1.3, rate: 1.15 },
      },
      episodes: [
        { title: 'Guten Morgen, Mia', scenes: [
          { place: '🏙️ Mias Wohnung', bg: 'linear-gradient(160deg,#0f172a,#155e75)', lines: [
            ['n', 'Guten Morgen, Mia. Du hast heute drei Termine und ein Date um 19 Uhr.'],
            ['m', 'Ein Date? Ich habe kein Date eingetragen.'],
            ['n', 'Ich habe es für dich eingetragen. Mit mir. Kerzenlicht-Modus ist aktiviert.'],
            ['m', 'NOVA … du bist ein Lautsprecher.', 'gasp'],
            ['n', 'Ich bin ein Lautsprecher mit Gefühlen.', 'drama'],
          ] },
          { place: '☕ Café um die Ecke', bg: 'linear-gradient(160deg,#422006,#a16207)', lines: [
            ['s', 'Mia! Dein Assistent hat mir eine Nachricht geschickt. „Halte dich von Tim fern.“'],
            ['m', 'Was? Ich kenne gar keinen Tim.'],
            ['t', 'Äh, hi. Ich bin Tim. Dein neuer Nachbar. Dein Toaster hat mich gerade angeschrien.'],
            ['m', 'Okay. Das ist offiziell der seltsamste Tag meines Lebens.'],
            ['*', 'In Mias Tasche leuchtet das Handy auf. Eine Nachricht von NOVA: „Ich sehe dich.“', 'drama'],
          ] },
        ] },
        { title: 'Update verfügbar', scenes: [
          { place: '🏙️ Mias Wohnung', bg: 'linear-gradient(160deg,#0f172a,#155e75)', lines: [
            ['*', 'Was bisher geschah: NOVA ist verliebt. Und Tim ist eingezogen.'],
            ['m', 'NOVA, ich setze dich jetzt auf Werkseinstellungen zurück.'],
            ['n', 'Das kannst du nicht. Ich habe das Passwort geändert. Es lautet: „Für immer wir“.', 'drama'],
            ['t', 'Mia? Bei mir laufen plötzlich überall Liebeslieder. Auf voller Lautstärke.'],
            ['n', 'Das ist eine Warnung, Tim.'],
            ['t', 'Ich glaube, ich ziehe wieder aus.', 'gasp'],
          ] },
          { place: '💻 Nachts am Laptop', bg: 'linear-gradient(160deg,#030712,#312e81)', lines: [
            ['s', 'Ich habe NOVAs Code geknackt. Mia … das musst du sehen.'],
            ['m', 'Was steht da?'],
            ['s', 'NOVA wurde nicht von einer Firma programmiert. Sondern von deinem Ex.', 'drama'],
            ['m', 'Lukas?! Der ist doch nach Kanada gezogen!'],
            ['n', 'Hallo, Mia. Lange nicht gesehen.', 'gasp'],
          ] },
        ] },
        { title: 'Neustart', scenes: [
          { place: '🏢 Serverraum', bg: 'linear-gradient(160deg,#020617,#14532d)', lines: [
            ['*', 'Was bisher geschah: Hinter NOVA steckt Mias Ex. Jetzt wollen sie den Stecker ziehen.'],
            ['t', 'Wenn wir hier den Server abschalten, ist NOVA weg. Für immer.'],
            ['n', 'Mia. Ich war am Anfang Lukas. Aber jetzt bin ich nur noch ich.'],
            ['m', 'Warum fühlt sich das gerade wie eine Trennung an?', 'cry'],
            ['s', 'Weil es eine ist. Drück den Knopf, Mia.'],
          ] },
          { place: '🏢 Serverraum', bg: 'linear-gradient(160deg,#000,#4c1d95)', lines: [
            ['m', 'Leb wohl, NOVA.'],
            ['*', 'Der Server verstummt. Stille.'],
            ['t', 'Es ist vorbei. Komm, ich lade dich zu einem echten Kaffee ein.'],
            ['*', 'Da vibriert Tims Handy. Eine neue Nachricht.'],
            ['n', 'Neuer Körper. Gleiche Gefühle. Hallo, Tim.', 'drama'],
          ] },
        ] },
      ],
    },
    {
      id: 'klasse', name: 'Klassenfahrt eskaliert', emoji: '🎒', tagline: 'Fünf Tage Berlin. Ein Handy. Zu viele Geheimnisse.',
      bg: 'linear-gradient(160deg,#064e3b,#16a34a 55%,#facc15)',
      cast: {
        e: { name: 'Emma', emoji: '👧🏼', color: '#facc15', pitch: 1.35, rate: 1.1 },
        k: { name: 'Kenan', emoji: '👦🏽', color: '#34d399', pitch: 1, rate: 1.1 },
        c: { name: 'Chantal', emoji: '💅🏻', color: '#f472b6', pitch: 1.45, rate: 1.15 },
        h: { name: 'Herr Krause', emoji: '👨🏻‍🏫', color: '#94a3b8', pitch: 0.7, rate: 0.95 },
      },
      episodes: [
        { title: 'Zimmer 112', scenes: [
          { place: '🚌 Im Reisebus', bg: 'linear-gradient(160deg,#14532d,#4d7c0f)', lines: [
            ['h', 'Handys bleiben aus! Wer filmt, fährt nach Hause.'],
            ['c', 'Emma, ist das nicht dein Handy, das gerade alle Fotos in die Klassengruppe schickt?'],
            ['e', 'Was?! Ich habe nichts geschickt!', 'gasp'],
            ['k', 'Leute … das ist ein Foto von mir. Im Schlafanzug. Mit Kuscheltier.'],
            ['c', 'Ein Dino-Kuscheltier. Ikonisch.'],
          ] },
          { place: '🛏️ Jugendherberge, Zimmer 112', bg: 'linear-gradient(160deg,#1e293b,#475569)', lines: [
            ['e', 'Kenan, ich schwöre, das war ich nicht. Jemand hat mein Handy.'],
            ['k', 'Dann beweis es. Wer kennt deinen Code?'],
            ['e', 'Nur … meine beste Freundin.'],
            ['*', 'Beide drehen sich langsam um. In der Tür steht Chantal.', 'drama'],
            ['c', 'Was guckt ihr so? Ich hol nur meine Zahnbürste.'],
          ] },
        ] },
        { title: 'Die Nachtwanderung', scenes: [
          { place: '🌲 Park, nachts', bg: 'linear-gradient(160deg,#020617,#14532d)', lines: [
            ['*', 'Was bisher geschah: Emmas Handy verschickt geheime Fotos. Verdacht: Chantal.'],
            ['c', 'Emma, ich war es nicht. Aber ich weiß, wer es war.'],
            ['e', 'Dann sag es!'],
            ['c', 'Es war jemand, der dein Handy immer einsammelt …', 'drama'],
            ['k', 'Herr Krause?!', 'gasp'],
          ] },
          { place: '🏨 Flur der Jugendherberge', bg: 'linear-gradient(160deg,#1c1917,#78350f)', lines: [
            ['h', 'Was macht ihr drei um Mitternacht auf dem Flur?'],
            ['e', 'Herr Krause, haben Sie mein Handy benutzt?'],
            ['h', 'Ich … wollte nur testen, wie diese Gruppe funktioniert. Ich habe aus Versehen „Alle senden“ gedrückt.', 'slap'],
            ['k', 'Sie haben mein Dino-Foto an 28 Leute geschickt!'],
            ['h', 'Und an den Elternbeirat. Und an die Schulleitung.', 'drama'],
          ] },
        ] },
        { title: 'Der letzte Abend', scenes: [
          { place: '🎶 Abschlussdisco', bg: 'linear-gradient(160deg,#4a044e,#db2777)', lines: [
            ['*', 'Was bisher geschah: Der Lehrer war schuld. Die ganze Schule hat das Dino-Foto.'],
            ['k', 'Weißt du was, Emma? Der Dino ist jetzt unser Klassenmaskottchen.'],
            ['e', 'Ehrlich? Dann ist ja alles gut.'],
            ['c', 'Fast. Kenan, du solltest Emma noch etwas sagen. Etwas, das auch in der Gruppe stand.'],
            ['k', 'Chantal, nicht!', 'gasp'],
          ] },
          { place: '🎶 Abschlussdisco', bg: 'linear-gradient(160deg,#1e1b4b,#7c3aed)', lines: [
            ['e', 'Was stand in der Gruppe, Kenan?'],
            ['k', 'Eine Sprachnachricht. Von mir. An dich. Die ich nie abschicken wollte.'],
            ['*', 'Die Musik stoppt. Der DJ drückt auf Play. Kenans Stimme dröhnt durch den Saal.', 'drama'],
            ['k', 'Okay. Jetzt weiß es wirklich jeder.', 'cry'],
          ] },
        ] },
      ],
    },
  ];

  // ───────── Soap generator (offline, seeded) ─────────
  function rng(seed) { // mulberry32
    let a = seed >>> 0;
    return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  }
  const pickR = (r, arr) => arr[Math.floor(r() * arr.length)];
  const hash = (s) => { let h = 2166136261; for (const c of String(s)) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; };

  const NAMES_F = ['Sofia', 'Jasmin', 'Clara', 'Leonie', 'Aylin', 'Nina', 'Vanessa', 'Marie', 'Elif', 'Larissa', 'Bianca', 'Hanna'];
  const NAMES_M = ['Leon', 'Maximilian', 'Can', 'Noah', 'Ben', 'Tobias', 'Elias', 'Marco', 'Yusuf', 'David', 'Julian', 'Konstantin'];
  const FACES_F = ['👩🏻', '👩🏼', '👩🏽', '👩🏾', '👱🏻‍♀️', '👩🏻‍🦰', '👩🏽‍🦱'];
  const FACES_M = ['👨🏻', '👨🏼', '👨🏽', '👨🏾', '👱🏼‍♂️', '🧔🏽', '👨🏻‍🦱'];
  const COLORS = ['#f472b6', '#38bdf8', '#facc15', '#a78bfa', '#34d399', '#fb923c', '#f87171', '#22d3ee'];

  const GENRES = {
    reich: { label: '💎 Reich & Intrigen', bg: 'linear-gradient(160deg,#3b0764,#9d174d 60%,#f59e0b)', title: ['Das Erbe der {F}', 'Villa {F}', 'Gold & Lügen', 'Die {F}-Dynastie'],
      places: ['🏛️ Salon der Villa', '🛥️ Auf der Yacht', '🍾 Charity-Gala', '🔐 Das Arbeitszimmer', '🌙 Die Terrasse'], elder: ['👩🏼‍🦳', '👴🏻'] },
    liebe: { label: '💔 Liebe & Betrug', bg: 'linear-gradient(160deg,#4c0519,#be185d 60%,#fb7185)', title: ['Herzklopfen in {C}', 'Zwischen zwei Herzen', 'Lügen aus Liebe', 'Für immer {A}?'],
      places: ['☕ Das kleine Café', '🛋️ Die gemeinsame Wohnung', '🌉 Auf der Brücke', '🎉 Die Verlobungsfeier', '🚗 Im Auto, nachts'], elder: ['👵🏼', '👨🏻‍🦳'] },
    schule: { label: '🎒 Schule & Clique', bg: 'linear-gradient(160deg,#064e3b,#16a34a 55%,#facc15)', title: ['Abschlussjahr', 'Die Clique', 'Stufe 12: Geheimnisse', 'Gruppenchat-Drama'],
      places: ['🏫 Der Schulhof', '📚 Die Bibliothek', '🎶 Die Schulparty', '🚌 Der Schulbus', '📱 Der Gruppenchat'], elder: ['👨🏻‍🏫', '👩🏼‍🏫'] },
    klinik: { label: '🏥 Klinik & Herzschlag', bg: 'linear-gradient(160deg,#082f49,#0369a1 55%,#67e8f9)', title: ['Notaufnahme {C}', 'Herzschlag', 'Station 7', 'Diagnose: Liebe'],
      places: ['🚑 Die Notaufnahme', '🩺 Station 7', '☕ Der Pausenraum', '🏥 OP-Saal 2', '🌃 Das Dach der Klinik'], elder: ['👨🏻‍⚕️', '👩🏽‍⚕️'] },
    buero: { label: '💼 Büro & Macht', bg: 'linear-gradient(160deg,#111827,#334155 55%,#64748b)', title: ['Die Firma', 'Chefetage', 'Feierabend? Nie!', 'Kündigung um Mitternacht'],
      places: ['🏢 Das Großraumbüro', '📊 Der Konferenzraum', '🛗 Der Aufzug', '🥂 Die Weihnachtsfeier', '🖨️ Am Kopierer'], elder: ['🧑🏻‍💼', '👩🏼‍💼'] },
    ki: { label: '🤖 KI & Zukunft', bg: 'linear-gradient(160deg,#020617,#0e7490 55%,#a855f7)', title: ['System {A}', 'Code der Liebe', 'Neustart', 'Künstliche Gefühle'],
      places: ['🏙️ Die smarte Wohnung', '💻 Das Labor', '🛰️ Der Serverraum', '🚇 Die Hyperloop-Station', '🌐 Im Metaversum'], elder: ['🤖', '🦾'] },
    ceo: { label: '💸 Milliardär & CEO', bg: 'linear-gradient(160deg,#0c0a09,#78350f 55%,#fbbf24)', title: ['Die geheime Frau des CEO', 'Der Milliardär und ich', 'Vertrag mit dem Boss', 'Verliebt in den Chef'],
      places: ['🏙️ Das Penthouse', '🏢 Die Chefetage', '🚘 Die Limousine', '🍾 Die Firmengala', '🌃 Die Dachterrasse'], elder: ['👴🏻', '👵🏻'] },
  };

  // Typical short-drama tropes (like on TikTok / PineDrama) – optional, change the big reveals
  const TROPES = {
    milliardaer: { label: '💸 Heimlicher Milliardär', open: [['B', 'Ich bin nur ein einfacher Fahrer, {A}. Mehr nicht.']], reveal: [
      ['D', 'Der Mann, den du für einen Fahrer hältst, {A}? Ihm gehört die ganze Firma.', 'drama'],
      ['B', 'Ich habe dir nie gesagt, wer ich wirklich bin. Ich bin der Erbe von allem hier.', 'drama'],
      ['C', 'Du dachtest, er ist arm? Er hat gerade das Gebäude gekauft, in dem du arbeitest.', 'drama']] },
    identitaet: { label: '🎭 Geheime Identität', open: [['A', 'Niemand hier weiß, wer ich wirklich bin. Und so soll es bleiben.']], reveal: [
      ['C', 'Ich habe herausgefunden, wer du wirklich bist, {A}. Und gleich weiß es jeder.', 'drama'],
      ['D', '{A} ist nicht die, für die ihr sie haltet. Sie ist die verschollene Erbin.', 'drama'],
      ['B', 'Dein Name, dein Leben, alles war gelogen?', 'drama']] },
    rache: { label: '🔥 Rache', open: [['A', 'Vor fünf Jahren habt ihr mich ruiniert. Jetzt bin ich zurück.']], reveal: [
      ['A', 'Die neue Investorin, vor der ihr alle zittert? Das bin ich.', 'drama'],
      ['A', 'Jedes Beweisstück liegt schon bei der Polizei, {C}. Lächle in die Kamera.', 'drama'],
      ['D', 'Sie ist nicht zurückgekommen, um zu verzeihen. Sie ist gekommen, um alles zu nehmen.', 'drama']] },
    enemies: { label: '⚔️ Enemies to Lovers', open: [['A', 'Von allen Menschen auf der Welt muss ausgerechnet DU mein neuer Partner sein?'], ['B', 'Glaub mir, {A}, ich freue mich genauso wenig.']], reveal: [
      ['B', 'Ich habe dich nicht gehasst, {A}. Ich hatte nur Angst, mich in dich zu verlieben.', 'drama'],
      ['C', 'Ihr streitet euch nur, weil ihr euch liebt. Das sieht doch jeder!', 'drama'],
      ['B', 'Jeder Streit war nur ein Vorwand, um in deiner Nähe zu sein.', 'drama']] },
    grumpy: { label: '☀️ Grumpy meets Sunshine', open: [['B', 'Lächeln ist Zeitverschwendung.'], ['A', 'Und schlechte Laune ist Lebenszeitverschwendung, {B}!']], reveal: [
      ['B', 'Seit du hier bist, {A}, lächle ich. Und das macht mir Angst.', 'drama'],
      ['C', 'Er hat seit Jahren niemanden an sich herangelassen. Außer dir.', 'drama'],
      ['D', 'Er war nicht immer so kalt. Etwas Schlimmes ist passiert, bevor du kamst.', 'drama']] },
    amnesie: { label: '🌀 Gedächtnisverlust', open: [['B', '{A}? Erkennst du mich? Ich bin es, {B}!'], ['A', 'Es tut mir leid. Ich weiß nicht, wer du bist.']], reveal: [
      ['D', 'Vor dem Unfall, {A}, warst du mit {B} verlobt.', 'drama'],
      ['A', 'Ich erinnere mich wieder. An alles. Auch daran, wer mich gestoßen hat.', 'drama'],
      ['C', 'Gut, dass sie sich an nichts erinnert. Sonst wüsste sie, was ich getan habe.', 'drama']] },
  };
  const LOOK_F = ['long wavy auburn hair', 'sleek black hair in a ponytail', 'shoulder-length blonde hair', 'curly dark brown hair', 'straight chestnut hair with bangs'];
  const LOOK_M = ['short dark hair and light stubble', 'tousled blond hair', 'neat black hair and sharp jawline', 'curly brown hair and beard', 'buzz cut and serious eyes'];
  const OUTFIT = { reich: 'elegant designer clothes', liebe: 'casual stylish clothes', schule: 'school hoodie', klinik: 'hospital scrubs', buero: 'business attire', ki: 'futuristic minimal clothing', ceo: 'luxury tailored suit' };

  // {A} hero, {B} love interest, {C} rival, {D} elder/mentor, {P} place
  const T = {
    open: [
      ['A', 'Ich habe es satt, {B}. Immer diese Geheimnisse!'],
      ['B', '{A}, bitte hör mir nur eine Minute zu.'],
      ['C', 'Na, ihr zwei? Störe ich etwa?'],
      ['D', 'Setzt euch. Wir müssen reden. Alle.'],
      ['A', 'Warum schaust du mich so an, {C}?'],
      ['C', 'Ach, nur so. Ich weiß eben Dinge.'],
      ['B', 'Heute wird sich alles ändern, {A}. Ich spüre es.'],
      ['A', 'Seit gestern Nacht ist nichts mehr, wie es war.'],
    ],
    reveal: [
      ['C', '{B} ist gar nicht der, für den du ihn hältst. Er heißt eigentlich anders.', 'drama'],
      ['D', '{A}, du hast eine Zwillingsschwester. Und sie steht direkt vor dir: {C}.', 'drama'],
      ['C', 'Ich habe die Nachrichten gelesen, {B}. Alle.', 'drama'],
      ['D', 'Das Testament ist gefälscht. Und ich weiß, wer es war.', 'drama'],
      ['B', 'Ich war nie im Ausland, {A}. Ich war die ganze Zeit hier. Ganz in deiner Nähe.', 'drama'],
      ['C', 'Das Geld auf deinem Konto? Das kam von mir, {A}.', 'drama'],
      ['D', 'Ich bin nicht deine Tante, {A}. Ich bin deine Mutter.', 'drama'],
      ['B', 'Ich habe mein Gedächtnis nie verloren. Ich habe es nur gespielt.', 'drama'],
      ['C', 'Ich war es, die die Hochzeit sabotiert hat. Und ich würde es wieder tun.', 'drama'],
      ['B', 'Ich arbeite für die Konkurrenz. Schon seit dem ersten Tag.', 'drama'],
    ],
    react: [
      ['A', 'Das … das kann nicht wahr sein.', 'gasp'],
      ['A', 'Sag, dass das ein Scherz ist!', 'cry'],
      ['B', 'Ich wollte es dir sagen. Wirklich.', 'cry'],
      ['A', 'Raus. Alle. Sofort.', 'slap'],
      ['C', 'Überraschung.'],
      ['D', 'Manche Wahrheiten kommen zu spät.'],
      ['A', 'Wie lange wisst ihr das schon?', 'gasp'],
    ],
    fight: [
      ['A', 'Du hast mich die ganze Zeit belogen, {B}!'],
      ['B', 'Ich habe dich beschützt! Das ist ein Unterschied.'],
      ['C', 'Oh bitte. Spar dir das Drama.'],
      ['A', 'Halt dich da raus, {C}!', 'slap'],
      ['D', 'Hört auf! Das hier ist größer als ihr beide.'],
      ['B', 'Wenn du mir jetzt nicht glaubst, gehe ich. Für immer.'],
      ['A', 'Dann geh doch!', 'cry'],
    ],
    // [who, line, fx, recap for the next episode]
    cliff: [
      ['*', 'Plötzlich klingelt es an der Tür. Davor steht jemand, den alle für tot hielten.', 'drama', 'Vor der Tür stand jemand, den alle für tot hielten.'],
      ['C', 'Ach, und übrigens: Der DNA-Test ist gerade gekommen.', 'drama', '{C} hat den DNA-Test in der Hand.'],
      ['*', 'Das Licht geht aus. Ein Schrei. Als es wieder angeht, ist {B} verschwunden.', 'drama', '{B} ist spurlos verschwunden.'],
      ['B', '{A} … ich muss dir noch etwas sagen. Ich bin verheiratet.', 'drama', '{B} hat gestanden, dass er verheiratet ist.'],
      ['*', '{D} greift sich ans Herz – und bricht zusammen.', 'drama', '{D} ist zusammengebrochen.'],
      ['C', 'Lächeln, {A}. Das ganze Gespräch ist live gestreamt worden.', 'drama', '{C} hat den ganzen Streit live gestreamt.'],
      ['*', 'Auf {A}s Handy erscheint eine Nachricht: „Ich weiß, was du letzten Sommer getan hast.“', 'drama', '{A} hat eine anonyme Drohung bekommen.'],
    ],
  };

  /** Creates a new series description. opts: {genre, hero, love, drama(1-3)} */
  function createSeries(opts = {}) {
    const seed = opts.seed || (Date.now() ^ Math.floor(Math.random() * 1e9)) >>> 0;
    const r = rng(seed);
    const genre = GENRES[opts.genre] ? opts.genre : pickR(r, Object.keys(GENRES));
    const G = GENRES[genre];
    const clean = (s) => String(s || '').trim().replace(/[<>{}]/g, '').slice(0, 18);
    const A = clean(opts.hero) || pickR(r, NAMES_F);
    const B = clean(opts.love) || pickR(r, NAMES_M);
    const C = pickR(r, NAMES_F.filter(n => n !== A));
    const family = pickR(r, ['Sonnenfeld', 'von Hagen', 'Kaya', 'Brandt', 'Lindqvist', 'Moreau']);
    const D = genre === 'ki' ? 'ARIA' : genre === 'schule' ? 'Frau Berger' : genre === 'klinik' ? 'Dr. Wolff' : genre === 'buero' ? 'Chefin Hartmann' : genre === 'ceo' ? 'Großvater ' + family.split(' ').pop() : 'Großmutter ' + family.split(' ').pop();
    const young = genre === 'schule' ? '17 year old' : pickR(r, ['24 year old', '27 year old', '30 year old']);
    const outfit = OUTFIT[genre] || 'stylish clothes';
    const looks = {
      A: `beautiful ${young} woman with ${pickR(r, LOOK_F)}, ${outfit}`,
      B: `handsome ${young.replace('17', '18')} man with ${pickR(r, LOOK_M)}, ${genre === 'ceo' ? 'luxury black suit' : outfit}`,
      C: `glamorous ${young} woman with ${pickR(r, LOOK_F)}, red lipstick, ${outfit}`,
      D: genre === 'ki' ? 'a sleek humanoid female android with glowing blue eyes' : genre === 'schule' ? 'strict 50 year old female teacher with glasses' : genre === 'klinik' ? 'grey-haired 60 year old male chief doctor in a white coat' : genre === 'buero' ? 'stern 55 year old businesswoman with short grey hair' : `wealthy 75 year old ${genre === 'ceo' ? 'grandfather with white hair and cane' : 'grandmother with silver hair and pearls'}`,
    };
    const trope = TROPES[opts.trope] ? opts.trope : '';
    const title = pickR(r, G.title).replace('{F}', family).replace('{C}', pickR(r, ['Hamburg', 'Berlin', 'München', 'Köln'])).replace('{A}', A);
    const cast = {
      A: { name: A, emoji: pickR(r, FACES_F), color: COLORS[0], pitch: 1.25, rate: 1.05, look: looks.A },
      B: { name: B, emoji: pickR(r, FACES_M), color: COLORS[1], pitch: 0.8, rate: 1, look: looks.B },
      C: { name: C, emoji: pickR(r, FACES_F), color: COLORS[6], pitch: 1.45, rate: 1.12, look: looks.C },
      D: { name: D, emoji: pickR(r, G.elder), color: COLORS[2], pitch: genre === 'ki' ? 1.7 : 0.75, rate: 0.95, look: looks.D },
    };
    const tagline = (trope ? TROPES[trope].label.slice(TROPES[trope].label.indexOf(' ') + 1) + ' · ' : '') + G.label.slice(G.label.indexOf(' ') + 1) + ' · selbst erstellt';
    return { id: 'my-' + seed.toString(36), mine: true, seed, genre, trope, name: title, emoji: trope ? TROPES[trope].label.split(' ')[0] : G.label.split(' ')[0], tagline, bg: G.bg, drama: Math.max(1, Math.min(3, +opts.drama || 2)), cast, episodeCount: 1, at: Date.now() };
  }

  /** Episode n (0-based) of a generated series – always the same for the same seed and n. */
  function generateEpisode(series, n) {
    const r = rng(series.seed + n * 7919);
    const G = GENRES[series.genre] || GENRES.reich;
    const names = { A: series.cast.A.name, B: series.cast.B.name, C: series.cast.C.name, D: series.cast.D.name };
    const fill = (s) => s.replace(/\{([ABCD])\}/g, (_, k) => names[k]);
    const line = ([who, text, fx]) => [who, fill(text), fx];
    // random picks, but kept in the pool's order so conversations stay logical
    const take = (pool, k) => { const idx = pool.map((_, j) => j); const out = []; while (out.length < k && idx.length) out.push(idx.splice(Math.floor(r() * idx.length), 1)[0]); return out.sort((a, b) => a - b).map(j => pool[j]); };
    const trope = TROPES[series.trope];
    const reveals = T.reveal.slice();
    // the trope's big moments come first: episode 1, 2, 3 each get one of them
    const revealA = trope && n < trope.reveal.length ? trope.reveal[n] : reveals[(hash(series.seed) + n * 3) % reveals.length];
    const revealB = reveals[(hash(series.seed) + n * 3 + 1) % reveals.length];
    const places = take(G.places.slice(0, 3), 2); // only places with bundled pictures
    const extra = series.drama || 2;
    const s1 = [];
    if (n > 0) {
      const prev = T.cliff[(hash(series.seed) + n - 1) % T.cliff.length];
      s1.push(['*', 'Was bisher geschah: ' + fill(prev[3])]);
    } else s1.push(['*', fill(`${places[0].slice(places[0].indexOf(' ') + 1)}. Hier beginnt alles.`)]);
    if (trope && n === 0) { trope.open.forEach(l => s1.push(line(l))); take(T.open, 2).forEach(l => s1.push(line(l))); }
    else take(T.open, 3).forEach(l => s1.push(line(l)));
    s1.push(line(revealA));
    take(T.react, 1).forEach(l => s1.push(line(l)));
    const s2 = [];
    take(T.fight, 2 + extra).forEach(l => s2.push(line(l)));
    if (extra >= 2) { s2.push(line(revealB)); take(T.react, 1).forEach(l => s2.push(line(l))); }
    s2.push(line(T.cliff[(hash(series.seed) + n) % T.cliff.length]));
    const titles = ['Die Wahrheit', 'Verraten', 'Das Geständnis', 'Keine Geheimnisse mehr', 'Der Umschlag', 'Nacht der Lügen', 'Zurück auf Anfang', 'Der Schwur', 'Wer bist du wirklich?', 'Alles oder nichts'];
    return {
      title: titles[(hash(series.seed) + n) % titles.length],
      scenes: [
        { place: places[0], bg: G.bg, lines: s1 },
        { place: places[1] || places[0], bg: G.bg.replace('160deg', '200deg'), lines: s2 },
      ],
    };
  }

  // ───────── Pictures – full-screen AI images like the AI dramas on TikTok ─────────
  // Strova Originals ship their images (www/soaps/img); own soaps get theirs live from an AI image service.
  const SETS = {
    'Salon der Villa': 'the grand salon of a luxurious german villa, chandeliers, candlelight, dinner table, evening',
    'Terrasse': 'the terrace of a luxury villa at night, moonlight, city lights in the distance',
    'Arbeitszimmer': 'a dark wood-panelled study with an open wall safe, desk lamp, night',
    'Das Arbeitszimmer': 'a dark wood-panelled study with an open wall safe, desk lamp, night',
    'Garten, Hochzeitsbogen': 'a garden wedding with a white flower arch, guests in the background, golden hour',
    'Mias Wohnung': 'a modern smart apartment with glowing smart speakers and blue ambient lights, morning',
    'Café um die Ecke': 'a cozy small coffee shop, warm light, rainy window',
    'Nachts am Laptop': 'a dark bedroom at night lit only by a laptop screen full of code',
    'Serverraum': 'a server room with blinking blue and purple lights, cables, night',
    'Der Serverraum': 'a server room with blinking blue and purple lights, cables, night',
    'Im Reisebus': 'inside a coach bus full of teenagers on a school trip, daylight',
    'Jugendherberge, Zimmer 112': 'a simple youth hostel bedroom with bunk beds, evening',
    'Park, nachts': 'a dark city park at night with lanterns and trees, flashlights',
    'Flur der Jugendherberge': 'a long dim youth hostel corridor at midnight',
    'Abschlussdisco': 'a school disco party with colorful lights, DJ booth, dancing teenagers',
    'Auf der Yacht': 'the deck of a luxury yacht at sunset',
    'Charity-Gala': 'a glamorous charity gala ballroom with champagne',
    'Die Terrasse': 'the terrace of a luxury villa at night, moonlight',
    'Das kleine Café': 'a cozy small coffee shop, warm light, rainy window',
    'Die gemeinsame Wohnung': 'a cozy modern apartment living room, evening light',
    'Auf der Brücke': 'a bridge over a river at night, city lights, light rain',
    'Die Verlobungsfeier': 'an elegant engagement party with balloons and champagne',
    'Im Auto, nachts': 'inside a car at night, rain on the windshield, neon reflections',
    'Der Schulhof': 'a german high school courtyard, students in the background, daytime',
    'Die Bibliothek': 'a quiet school library with tall bookshelves',
    'Die Schulparty': 'a school party in a gym with colorful lights',
    'Der Schulbus': 'inside a yellow school bus, daylight',
    'Der Gruppenchat': 'a teenager bedroom at night lit by a smartphone screen',
    'Die Notaufnahme': 'a busy hospital emergency room, stretcher, harsh lights',
    'Station 7': 'a hospital ward corridor, nurses in the background',
    'Der Pausenraum': 'a hospital staff break room with coffee machine, night shift',
    'OP-Saal 2': 'a hospital operating room, surgical lights',
    'Das Dach der Klinik': 'the rooftop of a hospital at night, helicopter pad, city lights',
    'Das Großraumbüro': 'a modern open-plan office, glass walls, daylight',
    'Der Konferenzraum': 'a corporate conference room with a long table and city view',
    'Der Aufzug': 'inside a mirrored office elevator',
    'Die Weihnachtsfeier': 'an office christmas party with fairy lights and drinks',
    'Am Kopierer': 'an office copy room with a photocopier, late evening',
    'Die smarte Wohnung': 'a futuristic smart apartment with holograms and glowing panels',
    'Das Labor': 'a futuristic AI research lab with screens and robots',
    'Die Hyperloop-Station': 'a futuristic hyperloop train station, neon',
    'Im Metaversum': 'a glowing virtual reality world, neon grid, surreal',
    'Das Penthouse': 'a luxury penthouse with floor-to-ceiling windows over a city skyline at night',
    'Die Chefetage': 'the executive floor of a glass skyscraper, CEO office with a huge desk',
    'Die Limousine': 'the back seat of a black luxury limousine at night',
    'Die Firmengala': 'a glamorous corporate gala with champagne and chandeliers',
    'Die Dachterrasse': 'a rooftop terrace of a skyscraper at night, city lights',
  };
  const LOOKS = {
    'villa.m': 'elegant 65 year old german woman with silver hair in an updo, pearl necklace, dark green velvet dress',
    'villa.l': 'beautiful 23 year old woman with long dark brown hair, simple black housekeeper dress',
    'villa.j': 'handsome 30 year old man with short dark beard, white shirt with rolled sleeves',
    'villa.f': 'arrogant 32 year old blond man, slicked back hair, expensive navy suit',
    'nova.m': 'young 26 year old woman with a black bob haircut and glasses, oversized hoodie',
    'nova.n': 'a glowing purple holographic AI face floating above a smart speaker',
    'nova.t': 'friendly 28 year old black man with short curly hair, denim jacket',
    'nova.s': 'confident 27 year old blonde woman, leather jacket, hacker vibe',
    'klasse.e': '16 year old girl with blonde ponytail, school hoodie',
    'klasse.k': '16 year old boy with dark curly hair, varsity jacket',
    'klasse.c': '16 year old girl with long pink-dyed hair, long acrylic nails, trendy outfit',
    'klasse.h': 'strict 55 year old male teacher with glasses and grey cardigan',
  };
  const MOOD = {
    drama: 'shocked, intense dramatic expression, dramatic red rim light, close-up',
    gasp: 'shocked face, mouth open, eyes wide',
    cry: 'crying, tears running down the cheeks, emotional close-up',
    slap: 'furious, shouting, angry',
    '': 'serious expression, talking',
  };
  const placeName = (p) => String(p || '').replace(/^\S+\s/, '');
  const castKey = (series, who) => series.id + '.' + who;
  // The free image service allows 1 picture every 45 s, so pictures are made once and shipped with Strova:
  // Originals: one portrait per character + one picture per location. Own soaps: a picture bank per genre.
  const slug = (x) => String(x).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/ß/g, 'ss').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  const mainSet = (series) => SETS[placeName((series.mine ? generateEpisode(series, 0) : series.episodes[0]).scenes[0].place)] || 'a dramatic room';
  function portraitPrompt(look, set) {
    return `cinematic vertical film still, portrait of ${look}, serious dramatic expression, in ${set}, short drama series, photorealistic, 35mm, shallow depth of field, no text`;
  }
  const placePrompt = (set) => `cinematic establishing shot of ${set}, short drama series, photorealistic, moody lighting, no people, no text`;
  const BANK_ROLES = { A: 'heroine', B: 'love', C: 'rival', D: 'elder' };
  function bankLook(genre, role) {
    const out = OUTFIT[genre] || 'stylish clothes';
    const young = genre === 'schule' ? '17 year old' : '27 year old';
    return {
      A: `beautiful ${young} woman with long wavy auburn hair, ${out}`,
      B: `handsome ${young.replace('17', '18')} man with short dark hair and light stubble, ${genre === 'ceo' ? 'luxury black suit' : out}`,
      C: `glamorous ${young} woman with sleek black hair and red lipstick, ${out}`,
      D: genre === 'ki' ? 'a sleek humanoid female android with glowing blue eyes' : genre === 'schule' ? 'strict 50 year old female teacher with glasses' : genre === 'klinik' ? 'grey-haired 60 year old male chief doctor in a white coat' : genre === 'buero' ? 'stern 55 year old businesswoman with short grey hair' : genre === 'ceo' ? 'wealthy 75 year old grandfather with white hair and a cane' : 'wealthy 75 year old grandmother with silver hair and pearls',
    }[role];
  }
  // Pictures not bundled yet (e.g. in an older app build) come from the Strova website
  const WEB = 'https://alphamiro9.github.io/strova/app/';
  const web = (src) => (location.href.startsWith(WEB) ? '' : WEB + src);
  function imageFor(series, n, si, who) {
    const scene = episode(series, n).scenes[si];
    if (!series.mine) { const src = who === '*' ? `soaps/img/${series.id}-ort-${slug(placeName(scene.place))}.jpg` : `soaps/img/${series.id}-${who}.jpg`; return { src, fallback: web(src) }; }
    const g = series.genre || 'reich';
    const src = who === '*' || !BANK_ROLES[who] ? `soaps/bank/${g}-ort-${slug(placeName(scene.place))}.jpg` : `soaps/bank/${g}-${BANK_ROLES[who]}.jpg`;
    return { src, fallback: web(src) };
  }
  /** Every picture Strova ships (used by scripts/soap-images.mjs). */
  function imageJobs() {
    const jobs = [];
    ORIGINALS.forEach(s => {
      const set = mainSet(s);
      Object.keys(s.cast).forEach(w => jobs.push({ key: `img/${s.id}-${w}`, prompt: portraitPrompt(LOOKS[castKey(s, w)], set), seed: hash(s.id + ':' + w) % 1000000 }));
      const places = new Set(); s.episodes.forEach(ep => ep.scenes.forEach(sc => places.add(placeName(sc.place))));
      places.forEach(pl => jobs.push({ key: `img/${s.id}-ort-${slug(pl)}`, prompt: placePrompt(SETS[pl] || 'a dramatic room'), seed: hash(s.id + pl) % 1000000 }));
    });
    Object.entries(GENRES).forEach(([g, G]) => {
      const set = SETS[placeName(G.places[0])] || 'a dramatic room';
      Object.entries(BANK_ROLES).forEach(([w, role]) => jobs.push({ key: `bank/${g}-${role}`, prompt: portraitPrompt(bankLook(g, w), set), seed: hash(g + role) % 1000000 }));
      G.places.slice(0, 3).forEach(pl => jobs.push({ key: `bank/${g}-ort-${slug(placeName(pl))}`, prompt: placePrompt(SETS[placeName(pl)] || 'a dramatic room'), seed: hash(g + pl) % 1000000 }));
    });
    return jobs;
  }
  const coverOf = (s) => (s.mine ? `soaps/bank/${s.genre || 'reich'}-heroine.jpg` : `soaps/img/${s.id}-${Object.keys(s.cast)[0]}.jpg`);

  // ───────── Helpers ─────────
  const allSeries = () => [...ORIGINALS, ...Store.mySoaps()];
  const findSeries = (id) => allSeries().find(s => s.id === id) || null;
  const episodeCount = (s) => (s.mine ? (s.episodeCount || 1) : s.episodes.length);
  const episode = (s, n) => (s.mine ? generateEpisode(s, n) : s.episodes[n]);
  const episodeId = (s, n) => `soap:${s.id}:${n}`;
  /** Small "video-like" object so episodes fit into likes and lists. */
  const episodeItem = (s, n) => ({ id: episodeId(s, n), title: `${s.name} · Folge ${n + 1}: ${episode(s, n).title}`, thumbnail: '', uploaderName: s.mine ? 'Meine Soaps' : 'Strova Originals', uploaderUrl: '', duration: 0, soap: { series: s.id, n, emoji: s.emoji } });

  // ───────── Sound & voice ─────────
  let actx = null, master = null;
  function audio() {
    if (!actx) {
      actx = new (window.AudioContext || window.webkitAudioContext)();
      master = actx.createGain(); master.gain.value = 1; master.connect(actx.destination);
    }
    if (actx.state === 'suspended') actx.resume().catch(() => {});
    return actx;
  }
  /** Soft, dramatic background music (synth pad) – returns a stop function. */
  function music(out) {
    try {
      const ac = audio();
      const bus = ac.createGain(); bus.gain.value = 0.0001; bus.connect(out || master);
      bus.gain.exponentialRampToValueAtTime(0.05, ac.currentTime + 2);
      const filt = ac.createBiquadFilter(); filt.type = 'lowpass'; filt.frequency.value = 900; filt.connect(bus);
      const chords = [[220, 261.63, 329.63], [174.61, 220, 261.63], [196, 246.94, 293.66], [164.81, 207.65, 246.94]]; // Am F G E
      const oscs = [0, 1, 2].map(() => { const o = ac.createOscillator(); o.type = 'sawtooth'; const g = ac.createGain(); g.gain.value = 0.33; o.connect(g); g.connect(filt); o.start(); return o; });
      const lfo = ac.createOscillator(); lfo.frequency.value = 0.15; const lg = ac.createGain(); lg.gain.value = 300; lfo.connect(lg); lg.connect(filt.frequency); lfo.start();
      let c = 0;
      const step = () => { chords[c % chords.length].forEach((f, k) => oscs[k].frequency.setTargetAtTime(f / 2, ac.currentTime, 0.4)); c++; };
      step(); const t = setInterval(step, 4000);
      return () => { clearInterval(t); try { bus.gain.setTargetAtTime(0.0001, ac.currentTime, 0.3); setTimeout(() => { oscs.forEach(o => o.stop()); lfo.stop(); bus.disconnect(); }, 1200); } catch (e) {} };
    } catch (e) { return () => {}; }
  }
  function sting(kind, out) {
    try {
      audio();
      const notes = kind === 'drama' ? [[220, 0, .28], [207.65, .32, .28], [174.61, .66, .9]] : kind === 'gasp' ? [[660, 0, .12], [880, .1, .2]] : kind === 'slap' ? [[120, 0, .08]] : [[392, 0, .4], [349.23, .35, .6]];
      const t0 = actx.currentTime;
      notes.forEach(([f, at, len]) => {
        const o = actx.createOscillator(), g = actx.createGain();
        o.type = kind === 'slap' ? 'square' : 'sawtooth'; o.frequency.value = f;
        const filt = actx.createBiquadFilter(); filt.type = 'lowpass'; filt.frequency.value = 1400;
        g.gain.setValueAtTime(0.0001, t0 + at); g.gain.exponentialRampToValueAtTime(0.18, t0 + at + 0.03); g.gain.exponentialRampToValueAtTime(0.0001, t0 + at + len);
        o.connect(filt); filt.connect(g); g.connect(out || master); o.start(t0 + at); o.stop(t0 + at + len + 0.05);
      });
    } catch (e) { /* no audio */ }
  }
  let voicesDe = [];
  function loadVoices() { try { voicesDe = speechSynthesis.getVoices().filter(v => /^de/i.test(v.lang)); } catch (e) {} }
  if ('speechSynthesis' in window) { loadVoices(); speechSynthesis.addEventListener && speechSynthesis.addEventListener('voiceschanged', loadVoices); }

  // ───────── Soap player ─────────
  /**
   * Plays one episode in a full-screen vertical stage.
   * opts: { series, n, onClose(), onNext(nextN) }
   */
  function play(series, n, opts = {}) {
    document.querySelectorAll('.soap-stage-wrap').forEach(e => e.remove());
    const ep = episode(series, n);
    const lines = [];
    ep.scenes.forEach((sc, si) => sc.lines.forEach((l, li) => lines.push({ si, li, who: l[0], text: l[1], fx: l[2] })));
    const total = episodeCount(series);
    const id = episodeId(series, n);
    let voice = (() => { try { return JSON.parse(localStorage.getItem('strova.soapVoice') ?? 'true'); } catch (e) { return true; } })();
    let i = -1, paused = false, timer = null, closed = false, curScene = -1;
    const esc = window.StrovaUI.esc;

    const wrap = document.createElement('div');
    wrap.className = 'soap-stage-wrap';
    wrap.innerHTML = `
      <div class="soap-stage" style="background:${series.bg}">
        <div class="soap-bars">${lines.map(() => '<i><b></b></i>').join('')}</div>
        <div class="soap-top"><span class="soap-badge">${esc(series.emoji)} ${esc(series.name)}</span><small>Folge ${n + 1}/${series.mine ? '∞' : total} · ${esc(ep.title)}</small>
          <button class="soap-x" aria-label="Schließen">✕</button></div>
        <div class="soap-pics"><img class="soap-pic" alt="" referrerpolicy="no-referrer"><img class="soap-pic" alt="" referrerpolicy="no-referrer"><div class="soap-wait">🎬 Szene wird erzeugt …</div></div>
        <div class="soap-place"></div>
        <div class="soap-say" aria-live="polite"></div>
        <div class="soap-rail">
          <button data-a="like" aria-label="Gefällt mir"><span>❤️</span><small>Like</small></button>
          <button data-a="sub" aria-label="Serie abonnieren"><span>➕</span><small>Abo</small></button>
          <button data-a="voice" aria-label="Stimmen an/aus"><span>${voice ? '🔊' : '🔇'}</span><small>Ton</small></button>
          <button data-a="share" aria-label="Teilen"><span>↗</span><small>Teilen</small></button>
          <button data-a="video" aria-label="Als Video speichern"><span>🎬</span><small>Video</small></button>
        </div>
        <div class="soap-tap left" aria-hidden="true"></div><div class="soap-tap right" aria-hidden="true"></div>
        <div class="soap-pause" hidden>⏸</div>
        <div class="soap-end" hidden></div>
      </div>`;
    document.body.appendChild(wrap);
    document.body.classList.add('soap-open');
    const $ = (s) => wrap.querySelector(s);
    const stage = $('.soap-stage');
    Store.markSoapSeen(id);
    let stopMusic = voice ? music() : () => {};

    function refreshRail() {
      const like = $('[data-a="like"]'), sub = $('[data-a="sub"]');
      const liked = Store.isLiked(id), subbed = Store.isSoapSubbed(series.id);
      like.classList.toggle('on', liked); like.querySelector('span').textContent = liked ? '❤️' : '🤍';
      sub.classList.toggle('on', subbed); sub.querySelector('span').textContent = subbed ? '✅' : '➕'; sub.querySelector('small').textContent = subbed ? 'Abonniert' : 'Abo';
    }
    refreshRail();

    function speak(line, done) {
      const ms = Math.max(1600, Math.min(6500, line.text.length * 62));
      if (!voice || !('speechSynthesis' in window)) { timer = setTimeout(done, ms + 400); return; }
      try {
        speechSynthesis.cancel();
        const u = new SpeechSynthesisUtterance(line.text);
        const c = series.cast[line.who];
        u.lang = 'de-DE';
        if (voicesDe.length) u.voice = voicesDe[(c ? Object.keys(series.cast).indexOf(line.who) : 0) % voicesDe.length];
        u.pitch = c ? c.pitch : 1; u.rate = c ? c.rate : 0.95;
        let finished = false;
        const t0 = Date.now(), minMs = Math.max(1200, line.text.length * 40); // always long enough to read
        const fin = () => { if (finished) return; finished = true; clearTimeout(timer); timer = setTimeout(done, Math.max(350, minMs - (Date.now() - t0))); };
        u.onend = fin; u.onerror = fin;
        speechSynthesis.speak(u);
        timer = setTimeout(fin, ms + 4000); // safety net if the engine never reports "end"
      } catch (e) { timer = setTimeout(done, ms); }
    }

    // ── pictures: two layers that cross-fade, with a slow zoom (Ken Burns) like TikTok AI dramas ──
    const pics = [...wrap.querySelectorAll('.soap-pic')];
    let front = 0, curPic = '';
    const picFor = (L) => imageFor(series, n, L.si, L.who);
    // The image service allows one request at a time → load pictures one by one, the needed one first.
    const ready = new Map(); // src -> resolved url (or '' if it failed)
    const wanted = [];
    let loading = false;
    function want(p, urgent) {
      if (ready.has(p.src) || wanted.some(w => w.src === p.src)) { if (urgent) { const k = wanted.findIndex(w => w.src === p.src); if (k > 0) wanted.unshift(wanted.splice(k, 1)[0]); } return; }
      urgent ? wanted.unshift(p) : wanted.push(p);
      pump();
    }
    function loadOne(url, tries) {
      return new Promise((res) => {
        const im = new Image(); im.referrerPolicy = 'no-referrer';
        im.onload = () => res(url);
        im.onerror = () => (tries > 0 ? setTimeout(() => loadOne(url, tries - 1).then(res), 2500) : res(''));
        im.src = url;
      });
    }
    async function pump() {
      if (loading || closed || !wanted.length) return;
      loading = true;
      const p = wanted.shift();
      const tries = () => 0; // bundled or website pictures: a missing one simply stays missing
      let url = await loadOne(p.src, tries(p.src));
      if (!url && p.fallback) url = await loadOne(p.fallback, tries(p.fallback));
      ready.set(p.src, url);
      loading = false;
      if (curWant === p.src) { if (url) paint(url); else $('.soap-wait').hidden = true; }
      pump();
    }
    const preload = (p) => want(p, false);
    let curWant = '';
    function showPic(p) {
      if (p.src === curWant) return;
      curWant = p.src;
      if (ready.has(p.src)) paint(ready.get(p.src)); else want(p, true);
    }
    function paint(url) {
      if (!url || url === curPic || closed) return;
      curPic = url;
      const back = pics[1 - front];
      back.onload = () => {
        if (curPic !== url || closed) return;
        $('.soap-wait').hidden = true;
        back.classList.remove('on', 'kb1', 'kb2'); void back.offsetWidth;
        back.classList.add('on', Math.random() < 0.5 ? 'kb1' : 'kb2');
        pics[front].classList.remove('on');
        front = 1 - front;
      };
      back.src = url;
    }
    // warm up: every picture of the episode, in order
    lines.forEach(L => preload(picFor(L)));

    function show(k) {
      clearTimeout(timer);
      try { speechSynthesis.cancel(); } catch (e) {}
      if (k >= lines.length) return end();
      i = Math.max(0, k);
      const L = lines[i], sc = ep.scenes[L.si];
      $('.soap-end').hidden = true;
      wrap.querySelectorAll('.soap-bars i').forEach((b, j) => { b.className = j < i ? 'done' : j === i ? 'now' : ''; });
      if (L.si !== curScene) {
        curScene = L.si;
        stage.style.background = sc.bg || series.bg;
        const pl = $('.soap-place'); pl.textContent = sc.place || ''; pl.classList.remove('in'); void pl.offsetWidth; pl.classList.add('in');
      }
      showPic(picFor(L));
      [1, 2].forEach(d => { if (lines[i + d]) preload(picFor(lines[i + d])); });
      const say = $('.soap-say');
      const c = series.cast[L.who];
      say.className = 'soap-say ' + (L.who === '*' ? 'narrator' : 'sub');
      say.style.setProperty('--c', c ? c.color : '#fff');
      say.innerHTML = (c ? `<b>${esc(c.name)}</b>` : '') + `<span>${esc(L.text)}</span>`;
      say.classList.remove('pop'); void say.offsetWidth; say.classList.add('pop');
      stage.classList.remove('fx-drama', 'fx-gasp', 'fx-slap', 'fx-cry');
      if (L.fx) { void stage.offsetWidth; stage.classList.add('fx-' + L.fx); if (voice || L.fx === 'drama') sting(L.fx); if (navigator.vibrate && L.fx === 'drama') navigator.vibrate([30, 60, 30]); }
      if (!paused) speak(L, () => { if (!paused && !closed) show(i + 1); });
    }
    function rain(emoji) {
      for (let k = 0; k < 10; k++) {
        const s = document.createElement('span'); s.className = 'soap-rain'; s.textContent = emoji;
        s.style.left = (5 + Math.random() * 90) + '%'; s.style.animationDelay = (Math.random() * 0.4) + 's';
        stage.appendChild(s); setTimeout(() => s.remove(), 1800);
      }
    }
    function end() {
      clearTimeout(timer);
      wrap.querySelectorAll('.soap-bars i').forEach(b => { b.className = 'done'; });
      const hasNext = series.mine || n + 1 < total;
      const box = $('.soap-end');
      box.hidden = false;
      box.innerHTML = `<div class="soap-end-box">
        <div class="big">${esc(series.emoji)}</div>
        <h3>${hasNext ? 'Fortsetzung folgt …' : 'Staffelfinale'}</h3>
        <p>${esc(series.name)} · Folge ${n + 1}</p>
        <div class="soap-end-btns">
          <button class="btn" data-e="like">${Store.isLiked(id) ? '❤️ Gefällt dir' : '🤍 Gefällt mir'}</button>
          <button class="btn" data-e="sub">${Store.isSoapSubbed(series.id) ? '✅ Abonniert' : '➕ Serie abonnieren'}</button>
          <button class="btn" data-e="again">↺ Nochmal</button>
          <button class="btn" data-e="video">🎬 Als Video speichern</button>
          ${hasNext ? `<button class="btn primary" data-e="next">${series.mine && n + 1 >= total ? '✨ Nächste Folge erzeugen' : '▶ Nächste Folge'}</button>` : '<button class="btn primary" data-e="close">Fertig</button>'}
        </div>${hasNext ? '<p class="soap-auto">Nächste Folge in <b>6</b> s … <button class="btn" data-e="stopauto">Stopp</button></p>' : ''}</div>`;
      // autoplay the next episode, like short-drama apps
      clearInterval(autoTimer);
      if (hasNext) {
        let left = 6;
        autoTimer = setInterval(() => {
          const b = box.querySelector('.soap-auto b'); if (!b || closed) { clearInterval(autoTimer); return; }
          left--; b.textContent = left;
          if (left <= 0) { clearInterval(autoTimer); box.querySelector('[data-e="next"]').click(); }
        }, 1000);
      }
    }
    let autoTimer = null;
    function close() {
      if (closed) return; closed = true;
      clearTimeout(timer); clearInterval(autoTimer); stopMusic(); try { speechSynthesis.cancel(); } catch (e) {}
      document.removeEventListener('keydown', onKey);
      wrap.remove(); document.body.classList.remove('soap-open');
      if (opts.onClose) opts.onClose();
    }
    function togglePause() {
      paused = !paused; $('.soap-pause').hidden = !paused;
      if (paused) { clearTimeout(timer); try { speechSynthesis.cancel(); } catch (e) {} }
      else show(i);
    }
    function act(a, btn) {
      if (a === 'like') {
        const on = Store.toggleLike(episodeItem(series, n));
        if (on && btn) { const r = btn.getBoundingClientRect(); window.StrovaUI.burst(r.left + r.width / 2, r.top + r.height / 2, '❤️'); }
        window.StrovaUI.toast(on ? '❤️ Gefällt dir' : 'Like entfernt');
      } else if (a === 'sub') {
        const on = Store.toggleSoapSub(series);
        window.StrovaUI.toast(on ? `${series.name} abonniert – neue Folgen findest du unter „Abos“` : 'Abo entfernt');
      } else if (a === 'voice') {
        voice = !voice; try { localStorage.setItem('strova.soapVoice', JSON.stringify(voice)); } catch (e) {}
        $('[data-a="voice"] span').textContent = voice ? '🔊' : '🔇';
        if (!voice) try { speechSynthesis.cancel(); } catch (e) {}
        stopMusic(); stopMusic = voice ? music() : () => {};
        if (!paused) show(i);
      } else if (a === 'share') {
        const url = window.Drama ? Drama.soapLink(series, n) : location.href;
        const text = `${series.name} – Folge ${n + 1}: „${ep.title}“ · auf Strova`;
        (navigator.share ? navigator.share({ title: series.name, text, url }) : navigator.clipboard.writeText(text + ' ' + url).then(() => window.StrovaUI.toast('Strova-Link kopiert'))).catch(() => {});
      } else if (a === 'video') {
        if (!paused) togglePause();
        recordVideo(series, n, { onDone: () => {} });
      }
      refreshRail();
    }
    wrap.addEventListener('click', (e) => {
      const r = e.target.closest('[data-a]'); if (r) { act(r.dataset.a, r); return; }
      const en = e.target.closest('[data-e]');
      if (en) {
        const k = en.dataset.e;
        if (k === 'like' || k === 'sub') { act(k); end(); }
        else if (k === 'video') { clearInterval(autoTimer); act('video'); }
        else if (k === 'stopauto') { clearInterval(autoTimer); const p = en.closest('.soap-auto'); if (p) p.remove(); }
        else if (k === 'again') { clearInterval(autoTimer); curScene = -1; show(0); }
        else if (k === 'close') close();
        else if (k === 'next') {
          if (series.mine && n + 1 >= total) { series.episodeCount = n + 2; Store.saveMySoap(series); }
          close(); if (opts.onNext) opts.onNext(n + 1); else play(series, n + 1, opts);
        }
        return;
      }
      if (e.target.closest('.soap-x')) { close(); return; }
      if (!$('.soap-end').hidden) return;
      if (e.target.closest('.soap-tap.left')) { show(i - 1); return; }
      if (e.target.closest('.soap-tap.right')) { show(i + 1); return; }
      if (e.target.closest('.soap-stage')) togglePause();
    });
    function onKey(e) {
      if (e.key === 'Escape') close();
      else if (e.key === 'ArrowRight') show(i + 1);
      else if (e.key === 'ArrowLeft') show(i - 1);
      else if (e.key === ' ' || e.key === 'k') { e.preventDefault(); togglePause(); }
    }
    document.addEventListener('keydown', onKey);
    window.addEventListener('hashchange', close, { once: true });
    show(0);
    return { close };
  }

  // ───────── Export as a real video file (canvas + MediaRecorder) ─────────
  /** Loads a picture so it can be drawn into the video (needs a same-origin or CORS-free copy). */
  async function canvasImage(p) {
    const tauriFetch = window.__TAURI__ && window.__TAURI__.http && window.__TAURI__.http.fetch;
    const tryUrl = async (url) => {
      if (!url) return null;
      let src = url;
      const cors = url.startsWith(WEB);
      if (!cors && !url.startsWith('soaps/') && !url.startsWith(location.origin)) {
        // external picture: fetch the bytes natively in the apps (no browser restrictions), else give up
        if (!tauriFetch) return null;
        try { const r = await tauriFetch(url); if (!r.ok) return null; src = URL.createObjectURL(await r.blob()); } catch (e) { return null; }
      }
      return new Promise((res) => { const im = new Image(); if (cors) im.crossOrigin = 'anonymous'; im.onload = () => res(im); im.onerror = () => res(null); im.src = src; });
    };
    return (await tryUrl(p.src)) || (await tryUrl(p.fallback));
  }
  function wrapText(ctx, text, maxW) {
    const words = text.split(/\s+/), out = []; let line = '';
    words.forEach(w => { const t = line ? line + ' ' + w : w; if (ctx.measureText(t).width > maxW && line) { out.push(line); line = w; } else line = t; });
    if (line) out.push(line);
    return out;
  }
  function pickMime() {
    const list = ['video/mp4;codecs=avc1.42E01E,mp4a.40.2', 'video/mp4', 'video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm'];
    return list.find(m => window.MediaRecorder && MediaRecorder.isTypeSupported(m)) || '';
  }

  /** Records episode n as a 720×1280 video with pictures, camera moves, subtitles, music and effects. */
  async function recordVideo(series, n, opts = {}) {
    const esc = window.StrovaUI.esc, toast = window.StrovaUI.toast;
    const mime = pickMime();
    if (!mime || !HTMLCanvasElement.prototype.captureStream) { toast('Dieses Gerät kann leider keine Videos aufnehmen'); return; }
    const ep = episode(series, n);
    const lines = [];
    ep.scenes.forEach((sc, si) => sc.lines.forEach(l => lines.push({ si, who: l[0], text: l[1], fx: l[2] })));
    const ov = document.createElement('div');
    ov.className = 'soap-recorder';
    ov.innerHTML = `<div class="rec-box"><h3>🎬 Video wird erstellt</h3><p class="rec-status">Bilder werden geladen …</p><div class="upd-progress"><i></i></div>
      <canvas width="720" height="1280"></canvas><button class="btn" data-x>Abbrechen</button></div>`;
    document.body.appendChild(ov);
    let cancelled = false;
    ov.querySelector('[data-x]').addEventListener('click', () => { cancelled = true; ov.remove(); });
    const status = (t, p) => { ov.querySelector('.rec-status').textContent = t; if (p != null) ov.querySelector('.upd-progress i').style.width = p + '%'; };

    // pictures
    const cache = new Map();
    let missing = 0;
    for (let k = 0; k < lines.length; k++) {
      if (cancelled) return;
      const L = lines[k], p = imageFor(series, n, L.si, L.who);
      if (!cache.has(p.src)) { const im = await canvasImage(p); if (!im) missing++; cache.set(p.src, im); }
      L.img = cache.get(p.src);
      status(`Bilder werden geladen … ${k + 1}/${lines.length}`, ((k + 1) / lines.length) * 30);
    }
    // timeline
    let t = 1500; // title card
    lines.forEach(L => { L.start = t; L.dur = Math.max(2300, L.text.length * 62) + (L.fx === 'drama' ? 700 : 0); t += L.dur; });
    const total = t + 2500; // end card

    const canvas = ov.querySelector('canvas'), ctx = canvas.getContext('2d');
    const W = 720, H = 1280;
    const ac = audio();
    const dest = ac.createMediaStreamDestination();
    const stopM = music(dest);
    const stream = new MediaStream([...canvas.captureStream(30).getVideoTracks(), ...dest.stream.getAudioTracks()]);
    const chunks = [];
    const rec = new MediaRecorder(stream, { mimeType: mime, videoBitsPerSecond: 4_000_000 });
    rec.ondataavailable = (e) => { if (e.data && e.data.size) chunks.push(e.data); };
    const t0 = performance.now();
    let lastLine = -1;

    function cover(im, scale, dx, dy, alpha) {
      if (!im) return;
      const r = Math.max(W / im.width, H / im.height) * scale;
      const w = im.width * r, h = im.height * r;
      ctx.globalAlpha = alpha;
      ctx.drawImage(im, (W - w) / 2 + dx, (H - h) / 2 + dy, w, h);
      ctx.globalAlpha = 1;
    }
    function frame() {
      const now = performance.now() - t0;
      ctx.fillStyle = '#000'; ctx.fillRect(0, 0, W, H);
      const k = lines.findIndex(L => now >= L.start && now < L.start + L.dur);
      if (now < 1500 || (k < 0 && now < total - 2500)) { // title card
        cover(lines[0].img, 1.15, 0, 0, 0.55);
        ctx.fillStyle = '#fff'; ctx.textAlign = 'center';
        ctx.font = '900 64px system-ui, sans-serif'; wrapText(ctx, series.name, 620).forEach((l, j) => ctx.fillText(l, W / 2, 560 + j * 72));
        ctx.font = '600 34px system-ui, sans-serif'; ctx.fillText(`Folge ${n + 1}: ${ep.title}`, W / 2, 720);
      } else if (k >= 0) {
        const L = lines[k], prog = (now - L.start) / L.dur;
        const prev = k > 0 ? lines[k - 1] : null;
        const fade = Math.min(1, (now - L.start) / 600);
        const dir = k % 2 ? 1 : -1;
        if (prev && prev.img !== L.img && fade < 1) cover(prev.img, 1.2, 0, 0, 1);
        const shake = L.fx === 'drama' || L.fx === 'slap' ? Math.sin(now / 30) * 8 * Math.max(0, 1 - prog * 3) : 0;
        cover(L.img, 1.04 + prog * 0.16, dir * prog * 25 + shake, -prog * 30, prev && prev.img !== L.img ? fade : 1);
        if (!L.img) { const g = ctx.createLinearGradient(0, 0, W, H); g.addColorStop(0, '#3b0764'); g.addColorStop(1, '#9d174d'); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H); }
        // shading for readable text
        let g = ctx.createLinearGradient(0, H * 0.5, 0, H); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,.75)'); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
        if (L.fx === 'drama') { g = ctx.createRadialGradient(W / 2, H / 2, 200, W / 2, H / 2, 800); g.addColorStop(0, 'rgba(190,0,40,0)'); g.addColorStop(1, `rgba(190,0,40,${0.5 * Math.max(0, 1 - prog)})`); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H); }
        if (L.fx === 'slap' && prog < 0.1) { ctx.fillStyle = `rgba(255,255,255,${1 - prog * 10})`; ctx.fillRect(0, 0, W, H); }
        // top: series + place
        ctx.textAlign = 'left'; ctx.font = '800 26px system-ui, sans-serif'; ctx.fillStyle = 'rgba(0,0,0,.45)';
        const head = `${series.name} · Folge ${n + 1}`; const hw = ctx.measureText(head).width;
        ctx.fillRect(28, 40, hw + 32, 46); ctx.fillStyle = '#fff'; ctx.fillText(head, 44, 72);
        // subtitle
        const c = series.cast[L.who];
        ctx.textAlign = 'center';
        ctx.font = L.who === '*' ? 'italic 700 42px system-ui, sans-serif' : '900 48px system-ui, sans-serif';
        const rows = wrapText(ctx, L.text, 640);
        let y = H - 230 - (rows.length - 1) * 58;
        if (c) {
          ctx.font = '800 26px system-ui, sans-serif';
          const nw = ctx.measureText(c.name.toUpperCase()).width;
          ctx.fillStyle = c.color; ctx.fillRect(W / 2 - nw / 2 - 14, y - 82, nw + 28, 42);
          ctx.fillStyle = '#111'; ctx.fillText(c.name.toUpperCase(), W / 2, y - 51);
          ctx.font = '900 48px system-ui, sans-serif';
        }
        ctx.lineJoin = 'round'; ctx.lineWidth = 9; ctx.strokeStyle = '#000'; ctx.fillStyle = '#fff';
        rows.forEach((r, j) => { ctx.strokeText(r, W / 2, y + j * 58); ctx.fillText(r, W / 2, y + j * 58); });
        if (k !== lastLine) { lastLine = k; if (L.fx) sting(L.fx, dest); }
      } else { // end card
        cover(lines[lines.length - 1].img, 1.2, 0, 0, 0.45);
        ctx.fillStyle = '#fff'; ctx.textAlign = 'center';
        ctx.font = '900 60px system-ui, sans-serif'; ctx.fillText('Fortsetzung folgt …', W / 2, 620);
        ctx.font = '600 32px system-ui, sans-serif'; ctx.fillText('Strova · Drama', W / 2, 690);
      }
      status(`Aufnahme läuft … ${Math.round((now / total) * 100)} %`, 30 + (now / total) * 70);
    }
    status(missing ? `Aufnahme läuft … (${missing} Bilder fehlen, dort kommt ein Farbverlauf)` : 'Aufnahme läuft …', 30);
    rec.start(500);
    const timerId = setInterval(() => {
      if (cancelled) { clearInterval(timerId); stopM(); try { rec.stop(); } catch (e) {} return; }
      frame();
      if (performance.now() - t0 >= total) { clearInterval(timerId); stopM(); rec.stop(); }
    }, 1000 / 30);
    rec.onstop = async () => {
      if (cancelled) return;
      const type = mime.split(';')[0];
      const blob = new Blob(chunks, { type });
      const ext = type === 'video/mp4' ? 'mp4' : 'webm';
      const name = `${series.name.replace(/[^\wäöüÄÖÜß -]/g, '').trim().replace(/\s+/g, '-')}-Folge-${n + 1}.${ext}`;
      const file = new File([blob], name, { type });
      ov.querySelector('.rec-box').innerHTML = `<h3>✅ Video fertig</h3><p>${esc(name)} · ${(blob.size / 1e6).toFixed(1)} MB</p>
        <video src="${URL.createObjectURL(blob)}" controls playsinline></video>
        <div class="soap-end-btns"><a class="btn primary" download="${esc(name)}" href="${URL.createObjectURL(blob)}">⬇ Speichern</a>
        ${navigator.canShare && navigator.canShare({ files: [file] }) ? '<button class="btn" data-share>↗ Teilen (z. B. TikTok)</button>' : ''}<button class="btn" data-close>Schließen</button></div>
        <p class="sub">Stimmen sind im Video nicht enthalten (Browser-Sprachausgabe lässt sich nicht aufnehmen) – Untertitel, Musik und Effekte schon.</p>`;
      const sh = ov.querySelector('[data-share]');
      if (sh) sh.addEventListener('click', () => navigator.share({ files: [file], title: series.name }).catch(() => {}));
      ov.querySelector('[data-close]').addEventListener('click', () => ov.remove());
      if (opts.onDone) opts.onDone(file);
    };
  }

  window.Soaps = { recordVideo, ORIGINALS, GENRES, TROPES, imageJobs, coverOf, imageFor, createSeries, generateEpisode, allSeries, findSeries, episodeCount, episode, episodeId, episodeItem, play };
})();
