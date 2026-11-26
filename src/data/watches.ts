import type { ImageMetadata } from 'astro';
import front from '../assets/watch/front.png';
import threeQuarter from '../assets/watch/three_quarter.png';
import angled from '../assets/watch/angled.png';
import side from '../assets/watch/side.png';
import band from '../assets/watch/band.png';
import closeup from '../assets/watch/face_closeup.png';
import tilt from '../assets/watch/tilt.png';

export const renders = { front, threeQuarter, angled, side, band, closeup, tilt };

export interface Watch {
	slug: string;
	name: string;
	tagline: string;
	price: number;
	summary: string;
	image: ImageMetadata;
	gallery: ImageMetadata[];
	isNew?: boolean;
	highlights: { title: string; body: string }[];
	specs: Record<string, string>;
}

export const watches: Watch[] = [
	{
		slug: 'summit',
		name: 'Horolo Summit',
		tagline: 'Our toughest watch. Ever.',
		price: 799,
		isNew: true,
		summary:
			'A 49 mm titanium case, a 3000-nit sapphire display and up to 72 hours of battery. Built for the summit, comfortable on the commute.',
		image: threeQuarter,
		gallery: [threeQuarter, front, side, closeup],
		highlights: [
			{ title: 'Grade 5 titanium', body: 'Aerospace-grade titanium case that is light, strong and corrosion resistant.' },
			{ title: '72-hour battery', body: 'Three full days of normal use, up to 6 days in low-power expedition mode.' },
			{ title: 'Dual-band GPS', body: 'Precise tracking in dense cities, deep canyons and under heavy tree cover.' },
			{ title: 'Action button', body: 'A programmable orange button for workouts, waypoints or a stopwatch.' },
		],
		specs: {
			Case: '49 mm natural titanium',
			Display: 'Always-on LTPO OLED, up to 3000 nits',
			Crystal: 'Flat sapphire, raised titanium edge',
			'Water resistance': '100 m (ISO 22810)',
			Battery: 'Up to 72 h · 6 days low power',
			Sensors: 'Heart rate, blood oxygen, depth gauge, skin temperature',
			Connectivity: 'Bluetooth 5.3, Wi-Fi, dual-band GPS',
			Weight: '61.6 g (case only)',
		},
	},
	{
		slug: 'tide',
		name: 'Horolo Tide',
		tagline: 'Made for open water.',
		price: 649,
		summary:
			'Dive-ready to 40 m with a built-in depth gauge, water temperature sensor and a bezel you can read at a glance.',
		image: angled,
		gallery: [angled, front, band, side],
		highlights: [
			{ title: 'Depth gauge to 40 m', body: 'Real-time depth and water temperature for snorkelling and recreational diving.' },
			{ title: 'Swim tracking', body: 'Automatic stroke detection, lap counting and open-water route maps.' },
			{ title: 'Saltwater-proof', body: 'Marine-grade seals and a rinse mode that clears water from the speaker.' },
			{ title: 'Ocean band', body: 'A quick-dry woven band made from 60% recycled fibres.' },
		],
		specs: {
			Case: '45 mm titanium',
			Display: 'Always-on LTPO OLED, up to 2000 nits',
			Crystal: 'Sapphire',
			'Water resistance': '100 m, EN13319 dive certified',
			Battery: 'Up to 48 h',
			Sensors: 'Heart rate, depth gauge, water temperature',
			Connectivity: 'Bluetooth 5.3, Wi-Fi, GPS',
			Weight: '52.1 g (case only)',
		},
	},
	{
		slug: 'field',
		name: 'Horolo Field',
		tagline: 'Everyday essential.',
		price: 399,
		summary:
			'All the health and fitness features most people need, in a lighter case with a full day of battery and then some.',
		image: tilt,
		gallery: [tilt, front, threeQuarter, band],
		highlights: [
			{ title: 'Health at a glance', body: 'Heart rate, sleep stages and cycle tracking with weekly trends.' },
			{ title: '36-hour battery', body: 'From morning run to evening plans, with fast charging to 80% in 45 minutes.' },
			{ title: 'Crash & fall detection', body: 'Automatically alerts emergency contacts if you need help.' },
			{ title: 'Lightweight', body: 'Our lightest case, comfortable enough to sleep in.' },
		],
		specs: {
			Case: '42 mm aluminium',
			Display: 'Always-on OLED, up to 1000 nits',
			Crystal: 'Ion-strengthened glass',
			'Water resistance': '50 m',
			Battery: 'Up to 36 h',
			Sensors: 'Heart rate, accelerometer, gyroscope',
			Connectivity: 'Bluetooth 5.3, Wi-Fi, GPS',
			Weight: '32.9 g (case only)',
		},
	},
];

export const formatPrice = (n: number) =>
	new Intl.NumberFormat('en-GB', { style: 'currency', currency: 'GBP', maximumFractionDigits: 0 }).format(n);
