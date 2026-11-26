// Builds seed/seed.ndjson (dummy blog content) and seed/covers/*.jpg (cover images).
// Usage: node seed/build-seed.mjs && npx sanity dataset import seed/seed.ndjson production --replace
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const here = dirname(fileURLToPath(import.meta.url));
const rendersDir = resolve(here, '../src/assets/watch');
const coversDir = join(here, 'covers');
mkdirSync(coversDir, { recursive: true });

let keyCounter = 0;
const key = () => `k${(keyCounter++).toString(36).padStart(5, '0')}`;

// ---------------------------------------------------------------------------
// Cover images: a watch render on a coloured gradient.
// ---------------------------------------------------------------------------
async function makeCover(name, render, [from, to], scale = 0.8) {
	const W = 1600;
	const H = 1000;
	const bg = Buffer.from(
		`<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}">
			<defs><radialGradient id="g" cx="50%" cy="45%" r="75%">
				<stop offset="0" stop-color="${from}"/><stop offset="1" stop-color="${to}"/>
			</radialGradient></defs>
			<rect width="100%" height="100%" fill="url(#g)"/>
		</svg>`,
	);
	const size = Math.round(H * scale);
	const watch = await sharp(join(rendersDir, `${render}.png`)).resize(size, size).toBuffer();
	const file = join(coversDir, `${name}.jpg`);
	await sharp(bg)
		.composite([{ input: watch, left: Math.round((W - size) / 2), top: Math.round((H - size) / 2) }])
		.jpeg({ quality: 86, mozjpeg: true })
		.toFile(file);
	return file;
}

const imageRef = (file, alt) => ({ _type: 'image', _sanityAsset: `image@file://${file}`, alt });

// ---------------------------------------------------------------------------
// Tiny Markdown-ish to Portable Text converter, just enough for seed content.
// Supports: ## h2, ### h3, > quote, - bullets, 1. numbers, **bold**, *italic*, [text](url), ![alt](cover:name)
// ---------------------------------------------------------------------------
function spans(text) {
	const children = [];
	const markDefs = [];
	const re = /(\*\*[^*]+\*\*|\*[^*]+\*|\[[^\]]+\]\([^)]+\))/g;
	let last = 0;
	for (const m of text.matchAll(re)) {
		if (m.index > last) children.push({ _type: 'span', _key: key(), text: text.slice(last, m.index), marks: [] });
		const tok = m[0];
		if (tok.startsWith('**')) children.push({ _type: 'span', _key: key(), text: tok.slice(2, -2), marks: ['strong'] });
		else if (tok.startsWith('*')) children.push({ _type: 'span', _key: key(), text: tok.slice(1, -1), marks: ['em'] });
		else {
			const [, label, href] = tok.match(/\[([^\]]+)\]\(([^)]+)\)/);
			const k = key();
			markDefs.push({ _type: 'link', _key: k, href });
			children.push({ _type: 'span', _key: key(), text: label, marks: [k] });
		}
		last = m.index + tok.length;
	}
	if (last < text.length) children.push({ _type: 'span', _key: key(), text: text.slice(last), marks: [] });
	return { children, markDefs };
}

function block(style, text, extra = {}) {
	return { _type: 'block', _key: key(), style, ...spans(text), ...extra };
}

async function toPortableText(md, covers) {
	const out = [];
	for (const raw of md.trim().split('\n')) {
		const line = raw.trim();
		if (!line) continue;
		let m;
		if ((m = line.match(/^!\[(.*)\]\(cover:(.+)\)$/))) out.push({ ...imageRef(covers[m[2]], m[1]), _key: key(), caption: m[1] });
		else if (line.startsWith('### ')) out.push(block('h3', line.slice(4)));
		else if (line.startsWith('## ')) out.push(block('h2', line.slice(3)));
		else if (line.startsWith('> ')) out.push(block('blockquote', line.slice(2)));
		else if (line.startsWith('- ')) out.push(block('normal', line.slice(2), { listItem: 'bullet', level: 1 }));
		else if ((m = line.match(/^\d+\.\s+(.*)$/))) out.push(block('normal', m[1], { listItem: 'number', level: 1 }));
		else out.push(block('normal', line));
	}
	return out;
}

// ---------------------------------------------------------------------------
// Content
// ---------------------------------------------------------------------------
const categories = [
	{ id: 'adventure', title: 'Adventure', description: 'Field reports and trip diaries from people who take their Horolo a long way from home.' },
	{ id: 'guides', title: 'Guides', description: 'Practical how-tos to help you get the most out of your watch.' },
	{ id: 'health-fitness', title: 'Health & Fitness', description: 'The science behind the sensors, and how to use the numbers well.' },
	{ id: 'product-news', title: 'Product News', description: 'New watches, software updates and announcements.' },
	{ id: 'behind-the-scenes', title: 'Behind the Scenes', description: 'Inside our design studio and repair workshop in London.' },
];

const authors = [
	{ id: 'maya-lindqvist', name: 'Maya Lindqvist', role: 'Co-founder & CEO', bio: 'started Horolo after one too many dead batteries halfway up a hill. She still tests every new watch on the Cuillin Ridge.' },
	{ id: 'callum-reid', name: 'Callum Reid', role: 'Field Editor', bio: 'is a mountain leader and writer based in Aviemore. He has worn a Horolo on every expedition since 2018.' },
	{ id: 'ines-duarte', name: 'Ines Duarte', role: 'Head of Health Science', bio: 'leads our health research team. Before Horolo, she spent eight years studying sleep and exercise physiology at university.' },
	{ id: 'owen-fairclough', name: 'Owen Fairclough', role: 'Head of Workshop', bio: 'runs the Horolo repair workshop in Clerkenwell, where he and his team service around 1,200 watches a month.' },
];

const coverSpecs = {
	summit: ['three_quarter', ['#3a3a3f', '#0b0b0d'], 0.85],
	plateau: ['tilt', ['#9fb8c9', '#3d5a6c'], 0.8],
	zones: ['face_closeup', ['#ffd29a', '#ff7a45'], 0.9],
	battery: ['front', ['#d8f3dc', '#74c69d'], 0.8],
	workshop: ['side', ['#e9e4dc', '#b8ad9c'], 0.8],
	swim: ['angled', ['#a0e7ff', '#0077b6'], 0.8],
	repair: ['band', ['#f1f1f3', '#c7c7cc'], 0.75],
	sleep: ['front', ['#3c3c74', '#11112b'], 0.75],
	update: ['face_closeup', ['#e5e5ea', '#aeaeb2'], 0.9],
	ridge: ['side', ['#bcd3c2', '#52796f'], 0.75],
};

const posts = [
	{
		id: 'introducing-horolo-summit',
		title: 'Introducing Horolo Summit',
		cover: 'summit',
		categories: ['product-news'],
		author: 'maya-lindqvist',
		publishedAt: '2026-11-18T09:00:00Z',
		excerpt: 'Our toughest, brightest and longest-lasting watch yet, and the story of the two years it took to get here.',
		body: `
Two years ago, we wrote a list of everything our customers wished their Horolo could do. It was a long list. Today we're introducing the watch that ticks off nearly all of it: **Horolo Summit**.

## Tougher, by design
Summit's case is milled from a single block of grade 5 titanium. It is 40% stronger than the case on Horolo Tide, but only four grams heavier. A raised titanium rim protects the flat sapphire crystal, so the display survives the knocks that come with scrambling, climbing and everyday life.
We tested pre-production units on granite slabs, on ice axes and in the back of a very poorly packed rucksack. Not one crystal cracked.

## Seventy-two hours
Battery life is where Summit really pulls ahead. In normal use, with the always-on display and all-day heart rate, it lasts up to 72 hours. Switch to expedition mode and you'll get up to six days, with GPS fixes every two minutes.
- Up to 72 hours of normal use
- Up to 36 hours of continuous GPS workout tracking
- Up to 6 days in expedition mode
- Fast charge to 80% in 50 minutes

## Brighter than ever
The new display reaches 3,000 nits, so you can read it in direct snow glare. At night it dims to a single nit and switches to a red night mode that won't spoil your dark-adapted eyes.
![Horolo Summit's 3,000-nit display](cover:update)

## The action button
A new orange action button sits on the left side of the case. You can set it to start a workout, drop a waypoint, mark a lap or start a dive. Press and hold, and it sounds an 86-decibel siren that can be heard up to 180 metres away.
> We wanted a button you could find with gloves on, in the dark, without looking. — Priya Natarajan, Director of Design

## Availability
Horolo Summit is available to order today from £799, with deliveries starting next week. Every watch comes with our two-year warranty, free battery service and 30-day returns. [Compare models](/watches) to see how it stacks up.
`,
	},
	{
		id: 'seventy-two-hours-on-the-cairngorm-plateau',
		title: 'Seventy-two hours on the Cairngorm plateau',
		cover: 'plateau',
		categories: ['adventure'],
		author: 'callum-reid',
		publishedAt: '2026-11-06T08:30:00Z',
		excerpt: 'Three days, two nights and one charge. A winter crossing of Britain’s highest plateau with a pre-release Horolo Summit.',
		body: `
The forecast said winds of 60 miles an hour on the tops. The forecast was, if anything, optimistic.
I'd agreed to test a pre-release Horolo Summit on a three-day traverse of the Cairngorm plateau in late October. The brief was simple: wear it, use it, and don't charge it. What follows is a diary of how that went.

## Day one: Glenmore to the Shelter Stone
We left the car park at Glenmore at seven, under a sky the colour of wet slate. I set the watch to expedition mode, with GPS fixes every two minutes, and started a hike workout.
By the time we reached the plateau above Coire an t-Sneachda, the cloud had come down and visibility dropped to about thirty metres. This is where a watch earns its keep. The breadcrumb trail on Summit's display showed exactly where we'd come from, and the compass held steady even with the wind trying to knock us off our feet.
We dropped down to the Shelter Stone at dusk. Battery: 81%.

## Day two: Ben Macdui and the long white
The second day was the big one: up to Ben Macdui, Britain's second-highest summit, and across the plateau towards Cairn Toul.
### Navigation in a whiteout
Above 1,100 metres, the world turned white. Snow on the ground, cloud in the air, no horizon. I've navigated in conditions like this for fifteen years and it never gets easier.
I used the watch's waypoint feature to mark each bearing change and checked my pacing against the distance display. It was not a replacement for a map and compass, and it shouldn't be. But as a second opinion, it was reassuring.
> In a whiteout, you trust your compass, your pacing and your team. On this trip, I also trusted my wrist.
### Cold-weather battery
Lithium batteries hate the cold. Overnight the temperature in the bothy fell to -6°C. I kept the watch on my wrist inside my sleeping bag, which helps, and by morning the battery read 52%.

## Day three: Down to Glen Feshie
The final day was a long, knee-punishing descent into Glen Feshie. The cloud lifted around midday and we got our first proper view in two days: the whole of the Lairig Ghru laid out below us in rust and gold.
I stopped the workout at the bridge over the River Feshie. Total distance: 54.3 km. Total ascent: 2,870 m. Battery remaining: 23%.

## The verdict
Seventy-two hours in some of the worst weather Britain can offer, with GPS on the whole time, and the watch still had nearly a quarter of its battery left. I'm not easily impressed by gadgets. I was impressed by this one.
- **What worked:** battery life, display brightness, the action button with gloves on.
- **What I'd change:** I'd like the compass calibration prompt to be less frequent.
- **Would I take it again?** It's already packed for next month.
`,
	},
	{
		id: 'understanding-heart-rate-zones',
		title: 'Understanding heart rate zones',
		cover: 'zones',
		categories: ['health-fitness', 'guides'],
		author: 'ines-duarte',
		publishedAt: '2026-10-28T10:00:00Z',
		excerpt: 'What the five zones on your watch actually mean, how we calculate them, and how to use them to train smarter.',
		body: `
Heart rate zones are one of the most useful, and most misunderstood, features on any sports watch. Here's what they mean and how to use them.

## What is a heart rate zone?
A zone is a range of heart rates that corresponds to a particular kind of effort. Horolo uses five zones, based on your heart rate reserve: the difference between your resting heart rate and your maximum.
1. **Zone 1, recovery:** very easy. You could hold a conversation for hours.
2. **Zone 2, endurance:** comfortable. This is where you build an aerobic base.
3. **Zone 3, tempo:** moderately hard. Talking in short sentences.
4. **Zone 4, threshold:** hard. A pace you can hold for about an hour, at most.
5. **Zone 5, maximum:** very hard. Sustainable for a few minutes.

## How we calculate your zones
By default, your watch estimates your maximum heart rate from your age, then refines it from your workouts. After a few hard sessions, the estimate is usually within three or four beats per minute of a lab test.
If you know your maximum and resting heart rate from a lab or field test, you can enter them yourself in the Horolo app under **Health → Heart rate zones**.

## How to use them
Most people do too much of their training in zone 3. It feels productive, but it's too hard to build endurance efficiently and too easy to build real speed.
A good rule of thumb for endurance athletes is the 80/20 approach: about 80% of your training time in zones 1 and 2, and 20% in zones 4 and 5.
> Easy days should feel easy. Hard days should feel hard. Most people get stuck in the middle.

## A note on accuracy
Optical heart rate sensors work best when the watch is snug and sits a finger's width above your wrist bone. During activities with lots of wrist movement, like rowing or boxing, consider pairing a chest strap for the most accurate readings.
`,
	},
	{
		id: 'five-ways-to-make-your-battery-last-longer',
		title: 'Five ways to make your battery last longer',
		cover: 'battery',
		categories: ['guides'],
		author: 'owen-fairclough',
		publishedAt: '2026-10-15T09:00:00Z',
		excerpt: 'Small settings changes that add hours, or even days, to your Horolo’s battery life.',
		body: `
Every Horolo is designed to go the distance, but a few small changes can stretch your battery even further.
1. **Lower the always-on brightness.** The display is the biggest power draw. Dropping always-on brightness to medium can add up to 8 hours.
2. **Choose a dark watch face.** OLED pixels that are black use no power at all.
3. **Use smart GPS.** For long hikes, set GPS to fix every minute instead of every second. You'll barely notice the difference on the map.
4. **Turn off wrist-raise in bed.** Sleep mode does this automatically, so make sure your sleep schedule is set.
5. **Keep it warm.** In cold weather, wear your watch under your sleeve. Batteries lose capacity temporarily in the cold.
If your watch holds less than 80% of its original capacity within two years, we'll replace the battery for free. [Find out more about servicing](/services#care).
`,
	},
	{
		id: 'inside-the-workshop',
		title: 'Inside the workshop: where every Horolo comes home',
		cover: 'workshop',
		categories: ['behind-the-scenes'],
		author: 'owen-fairclough',
		publishedAt: '2026-10-02T11:00:00Z',
		excerpt: 'A morning in our Clerkenwell repair workshop, where twelve technicians service around 1,200 watches a month.',
		body: `
At 8am on a Tuesday, the workshop is quiet except for the hiss of the pressure tester and the radio playing very quietly in the corner.
Twelve technicians work here. Between them, they repair, service and test around 1,200 watches a month, from brand-new Summits with a scratched crystal to original Horolo Ones that have done ten years of fell running.

## The morning sort
Every repair pack that arrives is logged, photographed and given a tracking number before anyone touches it. Then each watch goes through the same diagnostic routine: battery health, sensor calibration, button response and a pressure test to 10 bar.
About a third of the watches that come in don't need a repair at all. A software reset, a clean or a new band is often enough.

## Replacing a crystal
The most common repair is a cracked or scratched crystal. On Summit, the sapphire is bonded to the case with a pressure-sensitive adhesive, so it can be removed with gentle heat rather than force.
![A Horolo Summit on the bench, ready for a new crystal](cover:repair)
The whole process takes about forty minutes, including twenty minutes for the adhesive to cure and a final pressure test.
> We design every watch so it can be opened, fixed and closed again. That decision is made on day one of a project, not at the end.

## Why it matters
Every watch we repair is one that doesn't end up in a drawer or a landfill. Last year, the workshop gave 13,800 watches a second life. We think that's the best thing we make.
`,
	},
	{
		id: 'open-water-season-swim-tracking',
		title: 'Open water season: a beginner’s guide to swim tracking',
		cover: 'swim',
		categories: ['guides', 'adventure'],
		author: 'callum-reid',
		publishedAt: '2026-09-12T07:00:00Z',
		excerpt: 'How to set up open-water swims, what the numbers mean, and a few safety tips for your first lake or sea swim.',
		body: `
Open-water swimming has exploded in popularity, and for good reason. Here's how to get the most from your Horolo before you get in.

## Setting up an open-water swim
On your watch, open **Workouts**, choose **Open Water Swim**, and wait for the GPS fix before you start. The watch locks the screen automatically to stop water from pressing buttons, and turning the crown unlocks it when you're out.

## What gets tracked
- Distance and pace per 100 metres
- Stroke type, stroke count and SWOLF score
- Your route, drawn on a map in the Horolo app
- Water temperature (Tide and Summit)

### What is SWOLF?
SWOLF is your strokes per length plus your time per length. Lower is better. It's a useful way to track efficiency over a season.

## Safety first
Your watch can tell you a lot, but it can't keep you safe on its own.
1. Never swim alone. Go with a club or a friend.
2. Wear a bright tow float so boats and lifeguards can see you.
3. Check water quality and tide times before you go.
4. Acclimatise slowly. Cold water shock is a real risk below 15°C.
The Tide and Summit's emergency siren can be triggered by holding the action button, even mid-swim.
`,
	},
	{
		id: 'why-we-design-for-repair',
		title: 'Why we design for repair',
		cover: 'ridge',
		categories: ['behind-the-scenes'],
		author: 'maya-lindqvist',
		publishedAt: '2026-08-29T09:00:00Z',
		excerpt: 'The most sustainable watch is the one you already own. Here’s how that principle shapes everything we make.',
		body: `
When Tomás and I started fixing dive computers in 2014, we kept running into the same problem: devices that were glued shut, with batteries that couldn't be replaced and parts that were never sold.
We promised ourselves that whatever we built would be different.

## What it means in practice
- Every Horolo can be opened without destroying the case.
- Batteries, crystals, buttons and sensors are all replaceable parts.
- We keep spare parts for at least ten years after a model is discontinued.
- Repair prices are published, and fixed before work begins.

## The trade-offs
Designing for repair isn't free. A watch that can be opened needs better seals, and making it thin is harder. Sometimes that means a millimetre of extra thickness. We think that's worth it.
> A watch that lasts ten years is worth more than one that's two millimetres thinner.
`,
	},
	{
		id: 'sleep-tracking-explained',
		title: 'Sleep tracking, explained',
		cover: 'sleep',
		categories: ['health-fitness'],
		author: 'ines-duarte',
		publishedAt: '2026-08-14T21:00:00Z',
		excerpt: 'How your watch estimates sleep stages, and why the trend matters more than any single night.',
		body: `
Your Horolo estimates sleep stages using movement and heart rate variability. It's not a sleep lab, but over weeks it gives a reliable picture of your patterns.

## The four stages
- **Awake:** brief wake-ups are normal; most aren't remembered.
- **Light (N1/N2):** about half of the night.
- **Deep (N3):** physical recovery, mostly in the first half of the night.
- **REM:** memory and learning, mostly towards morning.

## Look at the trend
Don't worry about a single bad night. The weekly view in the Horolo app is where the useful insights are: consistency of bedtime, total sleep and how your resting heart rate responds.
`,
	},
	{
		id: 'software-update-4-2',
		title: 'Software 4.2: what’s new',
		cover: 'update',
		categories: ['product-news'],
		author: 'maya-lindqvist',
		publishedAt: '2026-07-30T10:00:00Z',
		excerpt: 'Offline maps for Field, a new night mode and faster syncing, rolling out now.',
		body: `
Software 4.2 is rolling out to all Horolo watches from today. Highlights:
- **Offline topo maps** now on Horolo Field.
- **Red night mode** across all watch faces.
- **Twice-as-fast sync** with the Horolo app.
- **Battery estimates** for planned routes.
Your watch will update overnight while charging. You can also update manually in **Settings → Software update**.
`,
	},
];

// ---------------------------------------------------------------------------
// Build
// ---------------------------------------------------------------------------
const covers = {};
for (const [name, [render, colors, scale]] of Object.entries(coverSpecs)) {
	covers[name] = await makeCover(name, render, colors, scale);
}

const docs = [];
for (const c of categories) {
	docs.push({ _id: `category-${c.id}`, _type: 'category', title: c.title, slug: { _type: 'slug', current: c.id }, description: c.description });
}
for (const a of authors) {
	docs.push({ _id: `author-${a.id}`, _type: 'author', name: a.name, slug: { _type: 'slug', current: a.id }, role: a.role, bio: a.bio });
}
for (const p of posts) {
	docs.push({
		_id: `post-${p.id}`,
		_type: 'post',
		title: p.title,
		slug: { _type: 'slug', current: p.id },
		excerpt: p.excerpt,
		publishedAt: p.publishedAt,
		mainImage: imageRef(covers[p.cover], p.title),
		categories: p.categories.map((id) => ({ _type: 'reference', _ref: `category-${id}`, _key: key() })),
		author: { _type: 'reference', _ref: `author-${p.author}` },
		body: await toPortableText(p.body, covers),
	});
}

writeFileSync(join(here, 'seed.ndjson'), docs.map((d) => JSON.stringify(d)).join('\n') + '\n');
console.log(`Wrote ${docs.length} documents and ${Object.keys(covers).length} covers.`);
