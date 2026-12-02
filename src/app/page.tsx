import Link from "next/link";

type FEATURE = {
  title: string;
  titleTe: string;
  body: string;
  bodyTe: string;
};

const FEATURES: FEATURE[] = [
  {
    title: "Layered timeline",
    titleTe: "లేయర్డ్ టైమ్‌లైన్",
    body: "Drag, trim, split, snap and zoom. Copy, paste and duplicate in one keystroke.",
    bodyTe: "డ్రాగ్, ట్రిమ్, స్ప్లిట్, స్నాప్ మరియు జూమ్ చేయండి. ఒక కీ.strokeతో కాపీ, పేస్ట్ మరియు డ్యુప్లికేట్ చేయండి.",
  },
  {
    title: "Karaoke captions",
    titleTe: "కారియోకే క్యాప్షన్స్",
    body: "Whisper AI transcribes on your device with word level timing, then highlights each word.",
    bodyTe: "Whisper AI మీ డివైస్‌లో పదాల టైమింగ్‌తో ట్రాన్స్ఫారమ్ చేస్తుంది, ప్రతి పదాన్ని హైలైట్ చేస్తుంది.",
  },
  {
    title: "Auto cut silence",
    titleTe: "ఆటో కట్ సైలెన్స్",
    body: "Cuts dead air out of talking videos and keeps your looks, speed and transitions.",
    bodyTe: "మాటల వీడియోల నుండి మáu గాలిని తొలగిస్తుంది మరియు మీ లుక్స్, స్పీడ్ మరియు ట్రాన్సిషన్స్‌ను ఉంచుతుంది.",
  },
  {
    title: "Rich text engine",
    titleTe: "రిచ్ ٹెక్స్ట్ ఇంజన్",
    body: "Outlines, plates, letter spacing, shadows, 10 presets and pixel accurate export.",
    bodyTe: "వ్యుత్క్రమాలు, ప్లేట్‌లు, లేటర్ స్పేసింగ్, నிழల్లు, 10 ప్రీసెట్‌లు మరియు పిక్సెల్ కూర్పు ఎక్స్పోర్ట్.",
  },
  {
    title: "Cinematic looks",
    titleTe: "సినిమాటిక్ లుక్స్",
    body: "20 one tap grades from teal & orange to film noir, plus manual colour controls.",
    bodyTe: "టీల్ మరియు orange నుండి film noir వరకు 20一次 తల్పులు, మాన్యువల్ రంగు కంట్రోల్స్.",
  },
  {
    title: "Blend modes & keyframes",
    titleTe: "బ్లెండ్ మోడ్‌లు మరియు కీఫ్రేమ్‌లు",
    body: "Screen, multiply, overlay and more on overlays, animated with keyframes.",
    bodyTe: "ఓవర్‌లేయ్స్‌పై స్క్రీన్, మల్టిప్లయ్, ఓవర్‌లే మరియు మరిన్ని, కీఫ్రేమ్‌లతో యానిమేటెడ్.",
  },
  {
    title: "Audio that behaves",
    titleTe: "వర్తించే ఆడియో",
    body: "Real waveforms, fade in / out, per clip volume, voiceover and beat detection.",
    bodyTe: "అసలీ వేవ్‌ఫార్మ్‌లు, ఫేడ్ ఇన్ / అవుట్, ప్రతి క్లిప్ వాల్యూమ్, వాయిస్‌ఓవర్ మరియు బీట్ డిటెక్షన్.",
  },
  {
    title: "Stickers & shapes",
    titleTe: "స్టిక్కర్లు మరియు ఆకారాలు",
    body: "Emoji stickers and vector shapes in any colour, dropped straight onto the timeline.",
    bodyTe: "ఎమోజీ స్టిక్కర్లు మరియు వెక్టర్ ఆకారాలు ఏ రంగులోనైనా, టైమ్‌లైన్‌పై నేరుగా డ్రాప్ చేయండి.",
  },
  {
    title: "Auto reframe",
    titleTe: "ఆటో రీఫ్రేమ్",
    body: "Track the subject on-device and reframe 16:9 footage for Reels and Shorts automatically.",
    bodyTe: "విషయాన్ని డివైస్‌పై ట్రాక్ చేయండి మరియు 16:9 ఫుటేజ్‌ను Reels మరియు Shorts కు ఆటోమేటిక్‌గా రీఫ్రేమ్ చేయండి.",
  },
  {
    title: "Masks with keyframes",
    titleTe: "కీఫ్రేమ్‌లతో మాస్క్‌లు",
    body: "Circle, box or linear masks with feather, invert and animation — spotlight, reveal or blur part of any clip.",
    bodyTe: "సర్కిల్, బాక్స్ లేదా లీనియర్ మాస్క్‌లు ਫెథర్, ఇన్వర్ట్ మరియు యానిమేషన్ తో — క్లిప్‌లో ఏ భాగమైన దేనినైనా స్పాట్‌లైట్, రీవీల్ లేదా బ్లర్ చేయండి.",
  },
  {
    title: "Second video track",
    titleTe: "రెండవ వీడియో ట్రాక్",
    body: "Stack full-frame video layers with cover / contain framing, their own audio and blend modes.",
    bodyTe: "కవర్ / కేంతెన్ ఫ్రేమింగ్, వాటి స్వంత ఆడియో మరియు బ్లెండ్ మోడ్‌లతో పూర్తి ఫ్రేమ్ వీడియో లేయర్‌లను స్టాక్ చేయండి.",
  },
  {
    title: "AI background removal",
    titleTe: "AI బ్యాక్‌గ్రౌండ్ రిమూవల్",
    body: "Cut yourself (or a product) out of any clip on your own machine — no upload, no green screen.",
    bodyTe: "మీ మెషీన్‌లో ఏ క్లిప్ నుండి మీ మన్వ్ (లేదా ఒక ఉత్పత్తి) కట్ చేయండి — అప్‌లోడ్ లేదు, గ్రీన్ స్క్రీన్ లేదు.",
  },
  {
    title: "Edit by transcript",
    titleTe: "ట్రాన్స్‌క్రిప్షన్ ద్వారా ఎడిట్",
    body: "Delete a word and the video, audio and captions cut with it — transcribed on your device.",
    bodyTe: "ఒక పదాన్ని తొలగించండి మరియు వీడియో, ఆడియో మరియు క్యాప్షన్స్ దాని తో కట్ అవుతాయి — మీ డివైస్ ಮೇಲೆ ట్రాన్స్క్రైబ్ చేయబడింది.",
  },
  {
    title: "Beat sync",
    titleTe: "బీట్ సింక్",
    body: "Finds the BPM, puts markers on the timeline, snaps edits and cuts the video on the beat.",
    bodyTe: "BPMని కనుగొంటుంది, టైమ్‌లైన్‌పై మార్కర్లను ఉంచుతుంది, ఎడిట్స్‌ను స్నాప్ చేస్తుంది మరియు బీట్ మీద వీడియోను కట్ చేస్తుంది.",
  },
  {
    title: "Export anything",
    titleTe: "ఏదైనా ఎక్స్పోర్ట్ చేయండి",
    body: "Up to 4K MP4 or WebM, 24/30/60 fps, four quality levels. No watermark.",
    bodyTe: "ఏక్స్ 4K MP4 లేదా WebM, 24/30/60 fps, నాలుగు నాణ్యత స్థాయిలు. వాటర్‌మార్క్ లేదు.",
  },
];

const STEPS = [
  {
    step: "1",
    title: "Drop your clips",
    titleTe: "మీ క్లిప్‌లను డ్రాప్ చేయండి",
    body: "Phone footage, screen recordings, audio — nothing uploads.",
    bodyTe: "ఫోన్ ఫుటేజ్, స్క్రీన్ రికార్డింగ్‌లు, ఆడియో — ఏదీ అప్‌లోడ్ కాదు.",
  },
  {
    step: "2",
    title: "Let it do the boring part",
    titleTe: "అది బోరింగ్ భాగాన్ని చేస్తుంది",
    body: "Captions, silence cuts, reframing and beat marks, on-device.",
    bodyTe: "క్యాప్షన్స్, సైలెన్స్ కట్స్, రీఫ్రేమింగ్ మరియు బీట్ మార్క్‌లు, డివైస్‌పై.",
  },
  {
    step: "3",
    title: "Export and post",
    titleTe: "ఎక్స్పోర్ట్ మరియు పోస్ట్",
    body: "9:16, 1:1 or 4K, straight to your gallery. No watermark.",
    bodyTe: "9:16, 1:1 లేదా 4K, నేరుగా మీ గ్యాలరీకి. వాటర్‌మార్క్ లేదు.",
  },
];

const FAQS = [
  {
    q: "Where do my videos go?",
    qTe: " నా వీడియోలు ఎక్కడ పోతాయి?",
    a: "Nowhere. Import, edit and export all happen in the browser tab; the files sit in this browser's storage.",
    aTe: "ఎక్కడ కాదు. ఇంపోర్ట్, ఎడిట్ మరియు ఎక్స్పోర్ట్ అన్నీ బ్రౌజర్ టాబ్‌లో జరుగుతాయి; ఫైల్స్ ఈ బ్రౌజర్ స్టోరేజ్‌లో ఉంటాయి.",
  },
  {
    q: "Do I need an account?",
    qTe: "నాకు ఖాతా కావాలా?",
    a: "No. There is no login at all. Your projects are listed at /projects on this device.",
    aTe: "లేదు. లాగిన్ లేదు. మీ ప్రాజెక్ట్‌లు ఈ డివైస్‌పై /projects లో లిస్ట్ చేయబడ్డాయి.",
  },
  {
    q: "What happens if I clear my browser data?",
    qTe: "నా బ్రౌజర్ డేటాను క్లియర్ చేయితే ఏమి జరుగుతుంది?",
    a: "Projects are removed with it — export a Project backup (.json) or your videos to keep them.",
    aTe: "ప్రాజెక్ట్‌లు దానితో తొలగించబడతాయి — వాటిని ఉంచుకోవడానికి ప్రాజెక్ట్ బకప్ (.json) లేదా మీ వీడియోలను ఎక్స్పోర్ట్ చేయండి.",
  },
  {
    q: "Can I use it offline?",
    qTe: "నేను దాన్ని ఆఫ్‌లైన్‌లో ఉపయోగించవా?",
    a: "Yes. Install it from the browser (Add to home screen) and the editor opens without a network.",
    aTe: "అవును. బ్రౌజర్ నుండి ఇన్స్టాల్ చేయండి (హోమ్ స్క్రీన్‌కు జోడించండి) మరియు ఎడిటర్ నెట్‌వర్క్ లేకుండా తెరుచుతుంది.",
  },
];

export default function Home() {
  return (
    <main className="min-h-screen bg-neutral-950 text-neutral-100">
      <div
        className="pointer-events-none fixed inset-0 bg-[radial-gradient(ellipse_at_top,rgba(34,211,238,0.14),transparent_55%)]"
      />
      <div className="relative mx-auto flex max-w-5xl flex-col gap-12 px-5 py-16">
        <header className="flex flex-col items-start gap-5">
          <span className="rounded-full border border-cyan-400/40 bg-cyan-400/10 px-3 py-1 text-xs font-semibold tracking-wide text-cyan-300">
            Runs 100% in your browser · no signup • 100% మీ బ్రౌజర్‌లో ·
            సైన్-అప్ లేదు
          </span>
          <h1 className="text-5xl font-black leading-tight sm:text-6xl">
            Cut<span className="text-cyan-400">room</span>
          </h1>
          <p className="max-w-2xl text-lg text-neutral-300">
            A serious video editor in a browser tab. Keyframes, blend modes,
            karaoke captions, silence removal and 4K export — your footage never
            leaves your device.
            <br />
            బ్రౌజర్ టాబ్‌లో ఒక సీరియస్ వీడియో ఎడిటర్. కీఫ్రేమ్‌లు,
            బ్లెండ్ మోడ్‌లు, కరেওకే క్యాప్షన్స్, సైలెన్స్ రిమూవల్ మరియు
            4K ఎక్స్పోర్ట్ — మీ ఫుటేజ్ మీ డివైస్‌ను బట్టి ఉండదు.
          </p>
          <div className="flex flex-wrap items-center gap-3">
            <Link
              href="/editor"
              className="rounded-lg bg-cyan-400 px-6 py-3 font-semibold text-black transition hover:bg-cyan-300"
            >
              Start editing free • ఉచితంగా ఎడిటింగ్ শুরু చేయండి
            </Link>
            <Link
              href="/projects"
              className="rounded-lg border border-neutral-700 px-6 py-3 font-semibold text-neutral-200 transition hover:border-neutral-500"
            >
              Your projects • మీ ప్రాజెక్ట్‌లు
            </Link>
            <span className="text-sm text-neutral-500">
              4K export · no watermark · no signup • 4K ఎక్స్పోర్ట్ · వాటర్‌మార్క్
              లేదు · సైన్-అప్ లేదు
            </span>
          </div>
          <ul className="flex flex-wrap gap-x-5 gap-y-1 text-xs text-neutral-500">
            <li>· Footage never leaves your device • ఫుటేజ్ మీ డివైస్‌ను బట్టి ఉండదు</li>
            <li>· Works offline once installed • ఇన్స్టాల్ చేసిన తర్వాత ఆఫ్‌లైన్‌లో పనిచేస్తుంది</li>
            <li>· Projects saved automatically • ప్రాజెక్ట్‌లు ఆటోమేటిక్‌గా సేవ్ అవుతాయి</li>
            <li>· Open source • ఓపెన్ సోర్స్</li>
          </ul>
        </header>

        <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {FEATURES.map((f) => (
            <div key={f.title} className="rounded-xl border border-neutral-800 bg-neutral-900/60 p-4">
              <h2 className="text-sm font-semibold text-cyan-300">
                {f.title} • {f.titleTe}
              </h2>
              <p className="mt-1 text-sm leading-snug text-neutral-400">
                {f.body} <span className="text-neutral-600">{f.bodyTe}</span>
              </p>
            </div>
          ))}
        </section>

        <section className="grid gap-3 sm:grid-cols-3">
          {STEPS.map((s) => (
            <div key={s.step} className="rounded-xl border border-neutral-800 bg-neutral-900/40 p-4">
              <span className="text-xs font-bold text-cyan-400">{s.step}</span>
              <h3 className="mt-1 text-sm font-semibold">
                {s.title} • {s.titleTe}
              </h3>
              <p className="mt-1 text-sm leading-snug text-neutral-400">
                {s.body} <span className="text-neutral-600">{s.bodyTe}</span>
              </p>
            </div>
          ))}
        </section>

        <section className="rounded-xl border border-neutral-800 bg-neutral-900/60 p-6">
          <h2 className="text-xl font-bold text-white">
            100% free. No watermark. No signup. Your videos never leave your
            device.
            <br />
            100% ఉచితం. వాటర్‌మార్క్ లేదు. సైన్-అప్ లేదు. మీ వీడియోలు మీ
            డివైస్‌ను బట్టి ఉండవు.
          </h2>
          <p className="mt-2 text-sm text-neutral-400">
            4K export, AI auto captions, silence cut, beat sync, reframe, brand
            kit and templates — every tool is unlocked and runs locally in your
            browser.
            <br />
            4K ఎక్స్పోర్ట్, AI ఆటో క్యాప్షన్స్, సైలెన్స్ కట్, బీట్ సింక్,
            రీఫ్రేమ్, బ్రాండ్ కిట్ మరియు టెంప్లేట్‌లు — ప్రతి టూల్ లోకల్‌గా
            మీ బ్రౌజర్‌లో రన్ అవుతుంది.
          </p>
          <Link
            href="/editor"
            className="mt-4 inline-block rounded-lg bg-cyan-400 px-4 py-2 text-sm font-semibold text-black hover:bg-cyan-300"
          >
            Start editing • ఎడిటింగ్ మొదలు పెట్టండి
          </Link>
        </section>

        <section className="rounded-xl border border-neutral-800 bg-neutral-900/60 p-5">
          <h2 className="text-lg font-semibold">
            Questions • ప్రశ్నలు
          </h2>
          <dl className="mt-3 grid gap-3 sm:grid-cols-2">
            {FAQS.map((f) => (
              <div key={f.q}>
                <dt className="text-sm font-semibold text-neutral-200">
                  {f.q} • {f.qTe}
                </dt>
                <dd className="mt-0.5 text-sm leading-snug text-neutral-400">
                  {f.a} <span className="text-neutral-600">{f.aTe}</span>
                </dd>
              </div>
            ))}
          </dl>
        </section>

        <section className="rounded-xl border border-neutral-800 bg-neutral-900/60 p-5">
          <h2 className="text-lg font-semibold">
            Why it can beat CapCut • దీని వలే CapCutని ఓడించగలదు
          </h2>
          <ul className="mt-3 grid gap-2 text-sm text-neutral-300 sm:grid-cols-2">
            <li>
              · Private by design: no uploads, no account, no watermark. • డిజైన్
              లోపల: ఎలాంటి అప్‌లోడ్ లేదా ఖాతా లేదా వాటర్‌మార్క్ లేదు.
            </li>
            <li>
              · AI captions and silence cutting run locally on your device. • AI
              క్యాప్షన్స్ మరియు సైలెన్స్ కట్టింగ్ మీ డివైస్‌లో లోకల్‌గా
              రన్ అవుతుంది.
            </li>
            <li>
              · 4K exports and every tool included free. • 4K ఎక్స్పోర్ట్స్ మరియు
              ప్రతి టూల్ ఉచితంగా ఉంటుంది.
            </li>
            <li>
              · Open source: features ship every week, not once a quarter. • ఓపెన్
              సోర్స్: ఫీచర్‌లు వారం ప్రతి సారి Shipping కాను, నెలకు ఒకసారి కాదు.
            </li>
          </ul>
        </section>

        <footer className="flex flex-wrap items-center gap-4 pb-8 text-xs text-neutral-600">
          <span>
            Built with Next.js, WebCodecs and mediabunny. • Next.js, WebCodecs
            మరియు mediabunnyతో నిర్మితమయింది.
          </span>
          <Link href="/privacy" className="hover:text-cyan-300">
            Privacy Policy • ప్రైవేట్ సిత్ విధానం
          </Link>
        </footer>
      </div>
    </main>
  );
}
