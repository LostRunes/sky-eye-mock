/* Data for the Sky Eye mock. Palettes, services, courses, pricing settings and contact details
   are copied from the app (lib/app/palette.dart, lib/core/models/service_category.dart, the
   Supabase pricing_settings defaults). Crews, rates, bookings and people are DUMMY data. */
(function () {
  const IK = 'https://ik.imagekit.io/eslimd17h/skyeye';
  const img = (path, w = 800, h = 560) => `${IK}/${path}?tr=w-${w},h-${h},fo-auto,q-72`;

  const palettes = [
    { id: 'eucalyptus', name: 'themeEucalyptus', dark: false, background: '#F2EFE2', surface: '#FBFAF4', surfaceAlt: '#E4E5DA', ink: '#2D3536', accent: '#697C70', text: '#2D3536', textMuted: '#6B7470', border: 'rgba(45,53,54,0.14)', tints: ['#2D3536', '#98AA9D', '#B3C9D6'], navCircle: '#B3C9D6', swatches: ['#98AA9D', '#B3C9D6', '#F2EFE2', '#2D3536', '#697C70'] },
    { id: 'oatMilk', name: 'themeOatMilk', dark: false, background: '#FCF4E8', surface: '#FFFCF7', surfaceAlt: '#F8E3C4', ink: '#4B555D', accent: '#CF6E6C', text: '#353D43', textMuted: '#6E767C', border: 'rgba(93,105,115,0.14)', tints: ['#5D6973', '#F0C283', '#DCA7A1'], navCircle: '#F0C283', swatches: ['#F8E3C4', '#F0C283', '#5D6973', '#CF6E6C', '#DCA7A1'] },
    { id: 'vintageRose', name: 'themeVintageRose', dark: false, background: '#F6F0E1', surface: '#FCF9F1', surfaceAlt: '#EBE1C6', ink: '#5C5540', accent: '#AE7A87', text: '#3E3A2C', textMuted: '#7A735E', border: 'rgba(129,120,90,0.16)', tints: ['#81785A', '#8E88A3', '#C496A1'], navCircle: '#C496A1', swatches: ['#C496A1', '#919D85', '#8E88A3', '#EBE1C6', '#81785A'] },
    { id: 'deepTeal', name: 'themeDeepTeal', dark: true, background: '#304C57', surface: '#263F49', surfaceAlt: '#3B5A66', ink: '#07171B', accent: '#8FB8C0', text: '#F2F0EB', textMuted: '#B4C3C6', border: '#446D78', tints: ['#07171B', '#3D7580', '#D4D2CE'], navCircle: '#D4D2CE', swatches: ['#304C57', '#07171B', '#3D7580', '#5D8891', '#D4D2CE'] },
    { id: 'monochrome', name: 'themeMonochrome', dark: false, background: '#F4F4F2', surface: '#FFFFFF', surfaceAlt: '#E6E6E3', ink: '#1C1C1E', accent: '#1C1C1E', text: '#1C1C1E', textMuted: '#6E6E73', border: 'rgba(28,28,30,0.12)', tints: ['#1C1C1E', '#D9D9D5', '#BEBEBA'], navCircle: '#FFFFFF', swatches: ['#FFFFFF', '#E6E6E3', '#BEBEBA', '#6E6E73', '#1C1C1E'] },
  ];

  // rate: DUMMY standard price in rupees per unit (real rates come from the rate_cards table).
  const services = [
    { slug: 'agriculture', key: 'Agriculture', icon: 'agriculture', unit: 'unitPerAcre', unitShort: 'acre', type: 'instant', img: 'photos/agri/agri-141.jpg', rate: 550, qty: 12, min: 1, max: 200 },
    { slug: 'surveying', key: 'Surveying', icon: 'map', unit: 'unitPerAcre', unitShort: 'acre', type: 'quote', img: 'photos/survey/survey-237.jpg', rate: 1400, qty: 20, min: 1, max: 500 },
    { slug: 'inspection', key: 'Inspection', icon: 'solar_power', unit: 'unitPerHour', unitShort: 'hour', type: 'quote', img: 'photos/survey/survey-475.jpg', rate: 2400, qty: 3, min: 1, max: 24 },
    { slug: 'construction', key: 'Construction', icon: 'apartment', unit: 'unitPerHour', unitShort: 'hour', type: 'quote', img: 'photos/aerial/aerial-648.jpg', rate: 2200, qty: 4, min: 1, max: 24 },
    { slug: 'photography', key: 'Photography', icon: 'videocam', unit: 'unitPerShoot', unitShort: 'shoot', type: 'instant', img: 'photos/aerial/aerial-625.jpg', rate: 6000, qty: 1, min: 1, max: 5 },
    { slug: 'fpv', key: 'Fpv', icon: 'speed', unit: 'unitPerShoot', unitShort: 'shoot', type: 'instant', img: 'stills/fpv-resort.jpg', rate: 9000, qty: 1, min: 1, max: 5 },
    { slug: 'surveillance', key: 'Surveillance', icon: 'shield', unit: 'unitPerHour', unitShort: 'hour', type: 'quote', img: 'photos/govt/govt-580.jpg', rate: 3000, qty: 4, min: 1, max: 24 },
    { slug: 'delivery', key: 'Delivery', icon: 'inventory_2', unit: 'unitPerFlight', unitShort: 'flight', type: 'quote', img: 'photos/survey/survey-231.jpg', rate: 2500, qty: 2, min: 1, max: 20 },
    { slug: 'light_show', key: 'LightShow', icon: 'auto_awesome', unit: 'unitPerShow', unitShort: 'show', type: 'quote', img: 'services/swarm-drones.jpg', rate: 150000, qty: 1, min: 1, max: 3 },
  ];
  const bySlug = Object.fromEntries(services.map((s) => [s.slug, s]));

  const courses = [
    { name: 'courseExplorer', level: 'courseExplorerLevel', img: 'photos/edu/edu-356.jpg' },
    { name: 'courseMasterclass', level: 'courseMasterclassLevel', img: 'photos/labs/labs-592.jpg' },
    { name: 'courseFpv', level: 'courseFpvLevel', img: 'photos/new/fpv-academy.jpg' },
  ];

  // Supabase pricing_settings defaults (report hypotheses).
  const pricing = { travelFreeKm: 25, travelPerKm: 12, permitFee: 500, platformFeePct: 12, gstPct: 18 };

  /** The same steps as public.fill_price in supabase/migrations/20261207120000_initial_schema.sql. */
  function quote(base, distanceKm) {
    const travelKm = Math.round(Math.max(0, distanceKm - pricing.travelFreeKm) * 10) / 10;
    const travel = Math.round(travelKm * pricing.travelPerKm);
    const permit = pricing.permitFee;
    const subtotal = base + travel + permit;
    const fee = Math.round((subtotal * pricing.platformFeePct) / 100);
    const gst = Math.round(((subtotal + fee) * pricing.gstPct) / 100);
    return { base, travelKm, travel, permit, fee, gst, total: subtotal + fee + gst };
  }

  // DUMMY crews: names, ratings, distances and equipment are made up for the mock.
  const crews = [
    { id: 'c1', name: 'Sibasis Pradhan', initials: 'SP', rating: 4.9, jobs: 132, km: 6, years: 5, rpc: 'Small', langs: 'Odia, Hindi', drone: '16 L agri sprayer', services: ['agriculture', 'surveying', 'surveillance'] },
    { id: 'c2', name: 'Priyanka Mohanty', initials: 'PM', rating: 4.8, jobs: 87, km: 11, years: 4, rpc: 'Small', langs: 'Odia, English', drone: '4K camera quadcopter', services: ['photography', 'fpv', 'construction', 'inspection'] },
    { id: 'c3', name: 'Rakesh Behera', initials: 'RB', rating: 4.7, jobs: 64, km: 31, years: 3, rpc: 'Medium', langs: 'Odia, Hindi', drone: 'RTK mapping drone', services: ['surveying', 'construction', 'inspection', 'delivery'] },
    { id: 'c4', name: 'Ananya Das', initials: 'AD', rating: 5.0, jobs: 41, km: 9, years: 2, rpc: 'Micro', langs: 'Odia, English, Hindi', drone: 'FPV cinewhoop', services: ['fpv', 'photography'] },
    { id: 'c5', name: 'Debasish Nayak', initials: 'DN', rating: 4.6, jobs: 118, km: 42, years: 6, rpc: 'Medium', langs: 'Odia', drone: '10 L agri sprayer', services: ['agriculture', 'delivery', 'surveillance'] },
    { id: 'c6', name: 'SET Show Team', initials: 'ST', rating: 4.9, jobs: 23, km: 4, years: 3, rpc: 'Small', langs: 'Odia, Hindi, English', drone: '100-drone light-show fleet', services: ['light_show', 'surveillance'] },
  ];
  const crewsFor = (slug) => crews.filter((c) => c.services.includes(slug));

  // DUMMY bookings shown on the Bookings tab.
  const bookings = [
    { id: 'SE-24817', slug: 'agriculture', crew: 'c1', when: 'Tue, 16 Dec · 6:30 AM', where: 'Paddy field, Jatni, Khordha', qty: 12, km: 21, status: 'confirmed', mode: 'dronePlusPilot' },
    { id: 'SE-24790', slug: 'surveying', crew: 'c3', when: 'Fri, 19 Dec · 9:00 AM', where: 'Plot 214, Patia, Bhubaneswar', qty: 20, km: 31, status: 'quote', mode: 'dronePlusPilot' },
    { id: 'SE-24702', slug: 'photography', crew: 'c2', when: 'Sun, 30 Nov · 4:00 PM', where: 'Mayfair Lagoon, Bhubaneswar', qty: 1, km: 11, status: 'done', mode: 'dronePlusPilot', rating: 5 },
  ];

  // DUMMY saved items.
  const saved = { services: ['photography', 'surveying'], crews: ['c2', 'c1'] };

  const contact = { display: '+91 84550 41474', tel: 'tel:+918455041474', whatsApp: 'https://wa.me/918455041474', courses: 'https://courses.skyeyetechnology.in', site: 'https://skyeyetechnology.in' };

  const inr = (n) => '₹' + Math.round(n).toLocaleString('en-IN');

  window.SE = { img, palettes, services, bySlug, courses, pricing, quote, crews, crewsFor, bookings, saved, contact, inr };
})();
