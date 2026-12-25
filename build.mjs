import { readFile, mkdir, writeFile, cp, rm } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { build, transform } from 'esbuild';

import { buildRecoveryHero } from './recovery-hero-build.mjs';
import { buildCoverageMap } from './coverage-map-build.mjs';
import { recoveryKinetic } from './recovery-kinetic.mjs';
import { recoveryFeedback } from './recovery-feedback.mjs';
import { recoveryStories } from './recovery-stories.mjs';
import { serviceDetails, arrivalNote } from './service-details.mjs';
import { loadArticles, articlePage, blogIndex, blogStyles } from './blog.mjs';
import { enrichPages, seoHead, escapeHtml } from './seo.mjs';
import { pageLastModified } from './service-search-content.mjs';

const business = JSON.parse(await readFile('business.json', 'utf8'));
const allServices = [
  ['car-towing', 'Car towing', 'Arrange transport to a garage, home, or another destination.', '01'],
  ['emergency-recovery', 'Breakdown car recovery', 'Arrange pickup when your vehicle can’t continue the journey.'],
  ['flatbed-towing', 'Flatbed car towing & recovery', 'Ask about flatbed transport for a vehicle that needs to be carried off the road.', '03'],
  ['roadside-assistance', 'Roadside assistance', 'Describe the issue and your location so the team can assess the help you need.', '04'],
  ['accident-recovery', 'Accident car recovery', 'Discuss pickup for a damaged vehicle once the scene is safe.', '05'],
  ['battery-assistance', 'Battery assistance', 'Describe the vehicle and symptoms so the team can assess jump-start assistance.', '06'],
  ['luxury-car-transport', 'Luxury & Sports car recovery/towing', 'Discuss Luxury & Sports car recovery/towing for specialist or low-clearance vehicles.'],
  ['tyre-assistance', 'Towing after tyre damage', 'Arrange a tow if tyre or wheel damage leaves the vehicle unable to continue.'],
  ['fuel-delivery', 'Fuel assistance', 'Ask about help when you’ve run out of fuel.'],
  ['desert-recovery', 'Desert and off-road car recovery', 'Share the terrain and your location for desert and off-road car recovery.'],
  ['motorcycle-towing', 'Motorcycle transport', 'Arrange pickup for a motorcycle or scooter.'],
  ['truck-recovery', 'Commercial vehicle recovery', 'Discuss recovery options for a van, truck, or commercial vehicle.'],
  ['passing-assistance', 'Vehicle inspection transport', 'Arrange transport to a vehicle inspection or testing location.'],
  ['full-down-box-recovery', 'Full DOWN AND BOX CAR RECOVERY', 'Arrange protected car transport in an enclosed glass-box trailer.'],
  ['vehicle-recovery', 'Vehicle recovery', 'Arrange pickup and transport for a vehicle that cannot continue.'],
  ['car-recovery', 'Car recovery', 'Get your car from its breakdown location to a garage or destination.'],
  ['emergency-car-recovery-towing', 'Emergency car recovery and towing', 'Request urgent recovery and towing for a stranded car.'],
  ['basement-car-recovery', 'Basement car recovery', 'Arrange recovery from basement and underground parking.'],
];
const services = allServices.filter(([slug]) => ["car-towing", "emergency-recovery", "flatbed-towing", "roadside-assistance", "accident-recovery", "luxury-car-transport", "desert-recovery", "motorcycle-towing", "full-down-box-recovery", "emergency-car-recovery-towing", "basement-car-recovery"].includes(slug));
const name = business.name;
const contactReady = Boolean(business.whatsapp || business.phone);
const indexable = business.launchReady && Boolean(business.whatsapp);
const callHref = business.phone ? `tel:${business.phone}` : '';
const whatsappHref = business.whatsapp ? `https://wa.me/${business.whatsapp}` : '';
const email = typeof business.email === 'string' && /^[^\s@<>"]+@[^\s@<>"]+\.[^\s@<>"]+$/.test(business.email) ? business.email : '';
const emailHref = email ? 'mailto:' + email : '';
const emailNav = emailHref ? `<a href="${emailHref}">Email</a>` : '';
const footerContacts = `<address class="footer-contact-details"><p class="footer-contact-line"><a class="footer-contact-row" href="${callHref}"><span>Contact</span><span>${business.phone}</span></a></p><p class="footer-contact-line"><a class="footer-contact-row" href="${whatsappHref}"><span>WhatsApp</span><span>${business.phone}</span></a></p>${email ? `<p class="footer-contact-line"><a class="footer-contact-row" href="${emailHref}"><span>Email</span><span>${email}</span></a></p>` : ''}<p><span>Service area</span><span>Dubai, UAE</span></p></address>`;
const phone = callHref ? `<a class="button outline" href="${callHref}">Call now</a>` : '';
const whatsapp = business.whatsapp ? `<a class="button outline" href="https://wa.me/${business.whatsapp}">WhatsApp</a>` : '';
const brandWidths = [240, 384, 480, 640, 960];
const brandSource = width => `/assets/dcr-brand-${width}.webp`;
const brandSources = brandWidths.map(width => `${brandSource(width)} ${width}w`).join(', ');
const brand = (placement) => {
  const inHeader = placement === 'header';
  const sizes = inHeader ? '(max-width: 590px) 140px, (max-width: 1067px) 192px, (max-width: 1289px) 18vw, 232px' : '(max-width: 1055px) 232px, (max-width: 1200px) 22vw, 264px';
  return `<a class="brand brand--${placement}" href="/" aria-label="Dubai Car Recovery Near Me home"><img src="${brandSource(480)}" srcset="${brandSources}" sizes="${sizes}" width="960" height="315" alt="" decoding="async"${inHeader ? '' : ' loading="lazy" fetchpriority="low"'}></a>`;
};
const serviceIcons = [
  '<path d="M2 6h13v11H2zM15 10h4l3 4v3h-7"/><circle cx="6" cy="18" r="2"/><circle cx="18" cy="18" r="2"/>',
  '<path d="m13 2-9 12h7l-1 8 10-12h-7z"/>',
  '<path d="M2 13h14V8h4l2 4v5H2z"/><circle cx="6" cy="18" r="2"/><circle cx="18" cy="18" r="2"/>',
  '<path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 1 1 16 0Z"/><circle cx="12" cy="10" r="2"/>',
  '<path d="m12 3 8 3v6c0 4-3 7-8 9-5-2-8-5-8-9V6z"/><path d="m9 12 2 2 4-4"/>',
  '<rect x="3" y="7" width="17" height="10" rx="2"/><path d="M22 10v4M7 12h4M9 10v4m5-2h3"/>',
  '<path d="m3 14 4-5h10l4 5v4H3zM7 18v2m10-2v2M8 14h8"/>',
  '<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="3"/><path d="m6 6 2 2m8 8 2 2m0-12-2 2m-8 8-2 2"/>',
  '<path d="M4 21V4h10v17m-8-9h6M2 21h14m0-9h2l2 2v5a1 1 0 0 0 2 0V9l-3-3"/>',
  '<path d="m2 19 7-10 4 5 3-4 6 9M6 19h12"/><circle cx="17" cy="5" r="2"/>',
  '<circle cx="5" cy="17" r="3"/><circle cx="19" cy="17" r="3"/><path d="m5 17 5-7 4 7h5l-3-9h-3"/>',
  '<path d="M2 7h13v11H2zm13 4h4l3 4v3h-7M5 11h7"/><circle cx="6" cy="19" r="2"/><circle cx="18" cy="19" r="2"/>',
  '<path d="M5 3h14v18H5zm4 9 2 2 4-4M9 17h6"/>',
];
const serviceAdvice = [
  'Share where the car is parked, whether it can roll, and the address where it should be dropped off.',
  'Share a landmark or map pin. Describe any warning lights, leaks, or loss of power.',
  'Mention low clearance, locked wheels, and any access restrictions where the vehicle is parked.',
  'Describe the issue and say whether the vehicle is on a street or inside a parking structure.',
  'Arrange pickup once the scene is safe. Describe the damage and whether the vehicle can steer and roll.',
  'Share the make and model and describe what happens when you try to start the vehicle.',
  'Mention ground clearance, steering lock, and any manufacturer guidance on loading the vehicle.',
  'Tell the team which wheel is damaged and whether the vehicle can roll, steer, or be shifted into neutral.',
  'Share the correct fuel type and a safe access point near your vehicle.',
  'Provide a map pin and describe the surface, slope, and whether the vehicle is stuck or damaged.',
  'Tell the team the type of bike, whether it rolls, and where it needs to go.',
  'Provide the loaded weight, height, length, and whether cargo is still on board.',
  'Share your inspection centre, appointment time, and whether the vehicle can roll and steer.',
  'Share your car dimensions, ground clearance, pickup access, and destination for enclosed transport.',
  'Share the vehicle type, condition, pickup access, and destination so the team can assess recovery options.',
  'Share your car make and model, what happened, and whether it can roll, steer, or shift into neutral.',
  'Share your exact pickup point, car condition, and destination so the team can confirm urgent recovery arrangements.',
  'Share the parking level, ceiling height, ramp access, and whether your car can roll and steer so suitable recovery equipment can be arranged.',
];
const editorialImage = slug => {
  if (slug === 'full-down-box-recovery') return '/assets/service-editorial/enclosed.webp';
  if (['battery-assistance','roadside-assistance'].includes(slug)) return '/assets/service-editorial/roadside.webp';
  if (['car-towing','flatbed-towing','car-recovery','passing-assistance'].includes(slug)) return '/assets/service-editorial/safe-loading.webp';
  const fallback = {'truck-recovery':'vehicle-recovery'};
  return `/assets/recovery-scenes/${fallback[slug] || slug}.webp`;
};
const servicePhoto = (slug, title, eager = false) => {
  const original = editorialImage(slug);
  const editorial = original.startsWith('/assets/service-editorial/');
  const base = original.slice(0, -5);
  const source = editorial ? `${base}-1280-delivery-v1.webp` : original;
  const sources = editorial
    ? `${base}-640-delivery-v1.webp 640w, ${source} 1280w`
    : `${base}-360.webp 360w, ${base}-640.webp 640w, ${source} 1120w`;
  // Follow the existing wrapper, section padding and service-card grid widths.
  const sizes = eager
    ? '(max-width: 590px) calc(100vw - 32px - clamp(32px, 6vw, 72px)), (max-width: 820px) calc(min(760px, 100vw - 42px) - clamp(32px, 6vw, 72px)), calc(min(760px, 100vw - 80px) - clamp(32px, 6vw, 72px))'
    : '(max-width: 590px) calc(100vw - 32px - clamp(32px, 6vw, 72px) - clamp(36px, 6vw, 60px) - 2px), (max-width: 820px) calc((100vw - 42px - clamp(32px, 6vw, 72px) - 14px) / 2 - clamp(36px, 6vw, 60px) - 2px), calc((min(1280px, 100vw - 80px) - clamp(32px, 6vw, 72px) - 28px) / 3 - clamp(36px, 6vw, 60px) - 2px)';
  return `<figure class="service-editorial-photo"><img src="${source}" srcset="${sources}" sizes="${sizes}" alt="Illustration of ${title.toLowerCase()} in Dubai" width="${editorial ? 1280 : 1120}" height="${editorial ? 853 : 1400}" loading="${eager ? 'eager' : 'lazy'}" decoding="async"><figcaption>Illustrative service photography</figcaption></figure>`;
};
const cards = services.map(([slug, title, description], index) => `<article class="service-card">${servicePhoto(slug,title)}<span class="service-icon"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${serviceIcons[allServices.findIndex(s => s[0] === slug)] ?? serviceIcons[11]}</svg></span><h3>${title}</h3><p>${description}</p><a href="/services/${slug}/">Explore service <span aria-hidden="true">↗</span></a></article>`).join('');
const enquiryIcons = {
  menu: '<path d="M4 6h16M4 12h16M4 18h16"/>',
  person: '<circle cx="12" cy="8" r="3"/><path d="M5 20v-2a5 5 0 0 1 5-5h4a5 5 0 0 1 5 5v2"/>',
  phone: '<path d="M8 3H5a2 2 0 0 0-2 2 16 16 0 0 0 16 16 2 2 0 0 0 2-2v-3l-5-2-2 2a12 12 0 0 1-6-6l2-2z"/>',
  truck: '<path d="M2 6h12v11H2zM14 10h4l4 4v3h-8"/><circle cx="6" cy="18" r="2"/><circle cx="18" cy="18" r="2"/>',
  pin: '<path d="M19 10c0 5-7 10-7 10S5 15 5 10a7 7 0 1 1 14 0Z"/><circle cx="12" cy="10" r="2.5"/>',
  locate: '<circle cx="12" cy="12" r="6"/><circle cx="12" cy="12" r="2"/><path d="M12 2v4m0 12v4M2 12h4m12 0h4"/>',
  whatsapp: '<path d="M4 19.8 5 16a8 8 0 1 1 3.1 3l-4.1.8Z"/><path d="M9 8c-1 1-.4 3.1 1.2 4.8 1.7 1.8 3.8 2.5 4.9 1.4l.6-.8-2.4-1.1-.8.7a5.5 5.5 0 0 1-2.1-2.2l.6-.8-.9-2.2z"/>',
  sliders: '<path d="M4 7h16M4 17h16M8 4v6m8 4v6"/>',
  arrow: '<path d="M5 12h14m-6-6 6 6-6 6"/>',
  plus: '<path d="M5 12h14m-7-7v14"/>',
  copy: '<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2"/>',
};
const enquiryIcon = (name) => `<svg class="enquiry-icon" width="18" height="18" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round">${enquiryIcons[name]}</svg>`;
const mainNav = `<a href="/#homepage">Homepage</a><a href="/services/">Services</a><a href="/areas/">Areas</a><a href="/car-recovery-price-dubai/">Pricing</a><a href="/#faq">FAQs</a><a href="/about/">About</a><a href="/contact/">Contact</a>${emailNav}`;
const directContact = [
  callHref && `<a class="contact-cta contact-cta--call" href="${callHref}">${enquiryIcon('phone')} Call now</a>`,
  whatsappHref && `<a class="contact-cta contact-cta--whatsapp" href="${whatsappHref}">${enquiryIcon('whatsapp')} WhatsApp</a>`,
].filter(Boolean).join('');
const recoveryQuestions = [
  ['What should I have ready for a pickup?', 'Share your pickup point, vehicle make and model, what happened, and where you’d like the vehicle taken. Mention if it can’t roll, steer, or shift into neutral.'],
  ['How much will recovery cost?', 'The quote depends on the vehicle, the distance to your destination, and what’s needed to reach and load it. Ask the recovery team to confirm the price before you agree to the pickup.'],
  ['How soon can a truck reach me?', 'Pickup timing depends on your location, road access, and which truck is available for the job. Ask the team for an estimated pickup window when you share your location.'],
  ['Can I arrange Luxury & Sports car recovery/towing for a low-clearance vehicle?', 'Flatbed transport is available to request for sports and luxury cars. Mention low bumpers, steep ramps, or tight parking so the team can assess how to load the vehicle.'],
  ['What if my car is stuck in sand or off-road?', 'Share a map pin, the nearest road or track, and a photo of the terrain if you can take one safely. This helps the team assess access and what recovery equipment may be needed.'],
  ['Can I arrange towing after an accident?', 'Once the scene is safe and the vehicle can be moved, tell the team where it is, which parts are damaged, and whether the wheels and steering still move. Share the body shop or other drop-off address if you have it.'],
  ['Can I choose the drop-off point or schedule a pickup?', 'Use the pickup form’s optional details to add a garage, home or another agreed receiving address. Choose scheduled pickup to include your preferred date and time, then confirm the arrangements with the recovery team.'],
  ['How do I provide my pickup location?', 'Enter an address, map link, nearby landmark, road exit, or parking level in the optional pickup field. If the address is hard to find, add the entrance or other access details.'],
];

const faq = `<section class="recovery-faq" id="faq" aria-label="Frequently asked questions">
  <div class="wrap recovery-faq-layout">
    <div class="recovery-faq-list">
      ${recoveryQuestions.map(([question, answer], index) => `<details class="recovery-faq-item" name="recovery-faq"${index === 0 ? ' open' : ''}>
        <summary><span>${question}</span><span class="recovery-faq-indicator" aria-hidden="true">${enquiryIcon('plus')}</span></summary>
        <p>${answer}</p>
      </details>`).join('')}
    </div>
  </div>
</section>`;

const pickupChannel = (icon, title, href) => {
  const content = `${enquiryIcon(icon)}<span>${title}</span>`;
  return href
    ? `<a class="pickup-channel" href="${href}">${content}${enquiryIcon('arrow')}</a>`
    : `<button type="button" class="pickup-channel" disabled>${content}</button>`;
};

const booking = (heading) => `<section class="recovery-contact" id="request-recovery" aria-labelledby="pickup-heading">
<div class="wrap recovery-contact-layout">
  <div class="pickup-intro">
    <p class="eyebrow">${enquiryIcon('pin')} Dubai vehicle recovery</p>
    <${heading} id="pickup-heading">Request a vehicle pickup</${heading}>
    <p>Vehicle pickups are available within Dubai. Any onward destination is agreed from your Dubai pickup.</p>

  </div>
  <div class="pickup-form-stage">
    <div class="pickup-backdrop" aria-hidden="true">
      <div class="pickup-road-surface">
        <span class="pickup-lane-markings"></span>
        <span class="pickup-traffic-light"></span>
        <span class="pickup-traffic-light pickup-traffic-light-return"></span>
      </div>
    </div>
    <form id="booking" class="pickup-form" method="post" data-whatsapp="${business.whatsapp}">
    <div class="pickup-fields">
      <label><span>${enquiryIcon('person')} Your name <span aria-hidden="true">*</span></span><input name="name" autocomplete="name" maxlength="100" placeholder="Full name" required></label>
      <label><span>${enquiryIcon('phone')} Phone number <span aria-hidden="true">*</span></span><input name="phone" type="tel" autocomplete="tel" maxlength="30" minlength="7" placeholder="Include country code" required></label>
      <label class="pickup-wide"><span>${enquiryIcon('truck')} Recovery service <span aria-hidden="true">*</span></span><select name="service" required><option value="">Choose a service</option>${services.map(([slug, title]) => `<option value="${slug}">${title}</option>`).join('')}</select></label>
      <label class="pickup-wide"><span>${enquiryIcon('pin')} Dubai pickup location (optional)</span><input name="pickup" maxlength="300" placeholder="Dubai area, landmark, or map link"></label>
    </div>
    <details class="pickup-extra">
      <summary>${enquiryIcon('sliders')}<span>Vehicle, destination, and timing <small>Optional</small></span><span class="pickup-expand">${enquiryIcon('plus')}</span></summary>
      <div class="pickup-fields">
        <label>Vehicle<input name="vehicle" maxlength="120" placeholder="Make and model"></label>
        <label>Drop-off<input name="destination" maxlength="300" placeholder="Garage or address"></label>
        <label>Pickup timing<select name="timing"><option>As soon as available</option><option>Scheduled pickup</option></select></label>
        <label id="scheduled" hidden>Preferred date and time<input type="datetime-local" name="datetime"></label>
        <label class="pickup-wide">Anything else?<textarea name="details" rows="3" maxlength="700" placeholder="Vehicle condition or pickup access"></textarea></label>
      </div>
    </details>
    <div class="pickup-send">
      <button class="button pickup-submit"${whatsappHref ? ' data-whatsapp' : ''} type="submit" disabled>${enquiryIcon(business.whatsapp ? 'whatsapp' : 'copy')}<span>${business.whatsapp ? 'Continue on WhatsApp' : 'Copy enquiry'}</span>${enquiryIcon('arrow')}</button>
      <noscript><p>Enable JavaScript to prepare your enquiry.</p></noscript>
      <div class="pickup-send-note">
        <p>${business.whatsapp ? 'Review the message in WhatsApp and tap Send, then confirm the pickup plan and quote with the team.' : 'Copy your pickup details to share later.'}</p>
        <a class="pickup-privacy" href="/privacy/">Privacy information</a>
      </div>
      <p id="pickup-send-status" role="status"></p>
      <textarea id="pickup-message" rows="5" readonly aria-label="Prepared recovery enquiry" hidden></textarea>
    </div>
    </form>
  </div>

</div>
</section>`;
const showcaseServices = [
  ['car-towing', 'Car towing'],
  ['roadside-assistance', 'Roadside assistance'],
  ['emergency-recovery', 'Breakdown car recovery'],
  ['accident-recovery', 'Accident car recovery'],
  ['flatbed-towing', 'Flatbed car towing & recovery'],
  ['desert-recovery', 'Desert and off-road car recovery'],
  ['luxury-car-transport', 'Luxury & Sports car recovery/towing'],
  ['motorcycle-towing', 'Motorcycle transport'],
  ['full-down-box-recovery', 'Full DOWN AND BOX CAR RECOVERY'],
  ['vehicle-recovery', 'Vehicle recovery'],
  ['car-recovery', 'Car recovery'],
  ['emergency-car-recovery-towing', 'Emergency car recovery and towing'],
  ['basement-car-recovery', 'Basement car recovery'],
].filter(([slug]) => services.some(s => s[0] === slug));
const showcaseDescriptions = {
  'car-towing': 'Move your car to a garage or destination across Dubai.',
  'roadside-assistance': 'Get help with common roadside vehicle problems.',
  'emergency-recovery': 'Arrange pickup when a breakdown stops your journey.',
  'accident-recovery': 'Recover a damaged car once the scene is safe.',
  'flatbed-towing': 'Carry your vehicle securely on a flatbed platform.',
  'desert-recovery': 'Recover cars stuck in sand or off-road terrain.',
  'luxury-car-transport': 'Transport sports and luxury cars with care.',
  'motorcycle-towing': 'Arrange secure transport for your motorcycle.',
  'full-down-box-recovery': 'Transport a luxury car inside a protective glass-box trailer.',
  'vehicle-recovery': 'Arrange recovery for a stranded vehicle.',
  'car-recovery': 'Take your broken-down car to a garage or destination.',
  'emergency-car-recovery-towing': 'Request urgent pickup and towing for your car.',
  'basement-car-recovery': 'Recover a car from basement parking with clearance checked first.',
};

const showcaseCards = showcaseServices.map(([slug, title], index) => `<article class="showcase-card" data-service="${slug}">
  <img class="showcase-photo" src="/assets/service-cutouts-v2/${slug}.webp" alt="" width="1400" height="700" loading="lazy" decoding="async">
  <div class="showcase-card-content"><h3>${title}</h3><p>${showcaseDescriptions[slug]}</p></div>
  <button class="showcase-open" type="button" aria-label="Explore ${title}" aria-expanded="false" aria-controls="service-detail-${slug}"></button>
  <div class="showcase-detail" id="service-detail-${slug}" hidden><button type="button" class="showcase-close" aria-label="Close service details">${enquiryIcon('plus')}</button><h4>${title}</h4><p>${serviceDetails[slug]}</p><p>${arrivalNote}</p><div class="service-contact-actions">${directContact}</div><a class="service-read-more" href="/services/${slug}/">Read full service details ${enquiryIcon('arrow')}</a></div>
</article>`);

const serviceShowcase = `<section class="recovery-showcase" id="services" aria-labelledby="showcase-heading">
  <svg class="showcase-road" viewBox="0 0 1440 700" preserveAspectRatio="xMidYMax slice" aria-hidden="true" focusable="false">
    <defs>
      <linearGradient id="showcase-asphalt" x2="0" y2="1">
        <stop stop-color="#d7e0e4"/><stop offset="1" stop-color="#c0cdd3"/>
      </linearGradient>
      <path id="showcase-road-center" d="M-100 731C187 721 205 555 501 542S1012 650 1530 332"/>
      <path id="showcase-road-near-lane" d="M-100 749C187 739 205 573 501 560S1012 668 1530 350" pathLength="100"/>
      <path id="showcase-road-far-lane" d="M-100 713C187 703 205 537 501 524S1012 632 1530 314" pathLength="100"/>
    </defs>
    <use href="#showcase-road-center" class="showcase-road-shoulder"/>
    <use href="#showcase-road-center" class="showcase-road-asphalt"/>
    <use href="#showcase-road-center" class="showcase-road-markings"/>
    <use href="#showcase-road-near-lane" class="showcase-road-reflection"/>
    <use href="#showcase-road-near-lane" class="showcase-road-light"/>
    <use href="#showcase-road-far-lane" class="showcase-road-light showcase-road-light-return"/>
  </svg>
  <div class="showcase-inner">
    <div class="showcase-intro">
      <h2 id="showcase-heading">${enquiryIcon('pin')} <span>Dubai Car Recovery <b>/ Our Services</b></span></h2>
    </div>
    <div class="showcase-grid" role="group" tabindex="0" aria-label="${showcaseServices.length} recovery services. Swipe left or right, or use the arrow keys.">${showcaseCards.join('')}</div><div class="showcase-controls" role="group" aria-label="Service carousel controls"><button type="button" data-service-prev aria-label="Previous service">${enquiryIcon('arrow')}</button><button type="button" data-service-next aria-label="Next service">${enquiryIcon('arrow')}</button></div>

  </div>
</section>`;

const home = `<!-- recovery-hero -->
<div class="wallpaper-content">
${recoveryStories(showcaseServices, showcaseDescriptions, enquiryIcon, serviceDetails, arrivalNote, directContact)}
<!-- recovery-map -->
${booking('h2')}
${serviceShowcase}
${recoveryKinetic(enquiryIcon, services)}
<section class="closing-recovery" id="closing-recovery" aria-labelledby="closing-recovery-heading">
  <div class="closing-recovery-heading"><h2 id="closing-recovery-heading">Why choose us?</h2><p>Six reasons to choose Dubai Car Recovery.</p></div>
  <div class="recovery-care-diagram">
    <svg class="recovery-care-lines recovery-care-lines-desktop" viewBox="0 0 1000 700" preserveAspectRatio="none" aria-hidden="true"><defs><marker id="care-arrow" markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto"><path d="M1 1L7 4L1 7" fill="none" stroke="white" stroke-width="1.6"/></marker></defs><g fill="none" stroke="white" stroke-width="1.6" marker-end="url(#care-arrow)"><path d="M255 105L315 105L411 160"/><path d="M255 330L320 330L400 275"/><path d="M255 575L315 575L390 530"/><path d="M745 110L690 110L595 215"/><path d="M745 345L690 345L610 375"/><path d="M745 575L690 575L595 590"/></g></svg>
    <svg class="recovery-care-lines recovery-care-lines-mobile" viewBox="0 0 1000 700" preserveAspectRatio="none" aria-hidden="true"><defs><marker id="care-arrow-mobile" markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto"><path d="M1 1L7 4L1 7" fill="none" stroke="white" stroke-width="1.6"/></marker></defs><g fill="none" stroke="white" stroke-width="1.8" marker-end="url(#care-arrow-mobile)"><path d="M255 105L315 105L411 275"/><path d="M255 330L320 330L400 335"/><path d="M255 575L315 575L390 480"/><path d="M745 110L690 110L595 315"/><path d="M745 345L690 345L610 400"/><path d="M745 575L690 575L595 495"/></g></svg>
    <div class="recovery-care-notes recovery-care-notes-left">
      <div class="recovery-care-note"><strong>Secure wheel belts</strong><span>Straps hold your car in place.</span></div>
      <div class="recovery-care-note"><strong>Careful loading</strong><span>Clearance checked as we load.</span></div>
      <div class="recovery-care-note"><strong>Suitable recovery trucks</strong><span>Transport planned for your vehicle.</span></div>
    </div>
    <img class="closing-recovery-image" src="/assets/closing-recovery-white-truck-clean.webp" alt="Dark luxury sports car secured on a white recovery truck with a black grille" width="1024" height="1536" loading="lazy" decoding="async">
    <div class="recovery-care-notes recovery-care-notes-right">
      <div class="recovery-care-note"><strong>Steady transport</strong><span>Careful driving helps limit jolts.</span></div>
      <div class="recovery-care-note"><strong>Vehicle protection</strong><span>Attentive handling from pickup to drop-off.</span></div>
      <div class="recovery-care-note"><strong>Clear pickup timing</strong><span>Arrival estimates confirmed with you.</span></div>
    </div>
  </div>
</section>
${recoveryFeedback(business)}
${faq}

</div>`;
const pages = [
  ['/', name, 'Car towing, breakdown recovery, and roadside assistance in Dubai.', home],
  ['/services/', 'Car Recovery Services in Dubai', 'Compare car recovery services in Dubai, including towing, flatbed, basement, desert and motorcycle transport. Confirm pickup access, availability and a quote.', `<section class="section wrap"><h1>Car Recovery Services in Dubai</h1><p>Choose the service that fits your vehicle, its condition and the access at your Dubai pickup location. Compare the options below, then share your map pin, vehicle details and destination so the team can confirm suitable equipment, availability and a quote.</p><div class="service-grid">${cards}</div></section>`],
  ...services.map(([slug, title, description], index) => [`/services/${slug}/`, title, description, `<section class="section wrap narrow service-detail-page"><a class="back-link" href="/services/">← All services</a><h1>${title}</h1><p>${description}</p>${servicePhoto(slug,title,true)}<h2>Careful recovery, planned around your vehicle</h2><p>${serviceDetails[slug]}</p><h2>Respectful support, clear communication</h2><p>Tell us what matters for your vehicle. We plan suitable loading access, discuss the transport method, and confirm the destination before dispatch. Ask for wheel restraints, clearance checks and a careful handover appropriate to your car.</p><h2>Pickup and arrival</h2><p>${arrivalNote}</p><h2>What to share with the team</h2><p>${serviceAdvice[allServices.findIndex(s => s[0] === slug)]}</p><div class="service-contact-actions" role="group" aria-label="Contact the recovery team">${directContact}</div></section>`]),
  ['/book/', 'Request recovery', 'Request car recovery in Dubai. Share your pickup location, vehicle details and destination by WhatsApp, and the team confirms equipment and a quote.', booking('h1')],
  ['/about/', 'About', 'How Dubai Car Recovery Near Me handles vehicle recovery enquiries.', `<section class="section wrap narrow"><h1>About Dubai Car Recovery Near Me</h1><p>Tell us what happened, where your vehicle is, and where it needs to go. The recovery team uses those details to confirm what help is available and what it will cost.</p><a class="button" href="/services/">Explore services ↗</a></section>`],
  ['/contact/', 'Contact', 'Contact Dubai Car Recovery Near Me.', `<section class="section wrap narrow"><h1>Contact</h1>${contactReady ? `<div class="actions">${phone}${whatsapp}</div>` : '<p>Business contact details will be added before launch.</p>'}</section>`],
  ['/privacy/', 'Privacy', 'How this website handles enquiry details.', '<section class="section wrap narrow"><h1>Privacy</h1><p>Pickup and contact details entered in the form stay in your browser until you choose to open WhatsApp. Type your pickup address, landmark or map link manually in the optional pickup field. This website does not request your GPS location. WhatsApp handles the message when you choose to send it.</p><h2>Public reviews</h2><p>When you submit a review, your display name, rating, review text and submission date are stored using Cloudflare and published on this website. Do not include phone numbers, addresses or other private information in your review. A short-lived hashed network identifier is used to limit repeated submissions. Contact the recovery team if you need a review corrected or removed.</p></section>'],
  ['/terms/', 'Terms', 'How recovery enquiries are handled.', '<section class="section wrap narrow"><h1>Terms</h1><p>Submitting an enquiry starts a conversation. The recovery team confirms the pickup plan, price, and availability directly.</p></section>'],
  ['/disclaimer/', 'Disclaimer', 'About service availability and site photography.', '<section class="section wrap narrow"><h1>Disclaimer</h1><p>Service descriptions are general guidance. Ask the team to confirm availability for your vehicle and pickup location. The website photography is illustrative.</p></section>'],
];

enrichPages(pages, business, services);
const articles = await loadArticles();
pages.push(['/blogs/', 'Dubai Car Recovery Blogs & Towing Guides', 'English guides to Dubai towing and recovery. Plan flatbed, basement, luxury car, motorcycle and desert recovery pickups.', blogIndex(articles)]);
pages.push(...articles.map(a => [`/blogs/${a.slug}/`, a.title, a.description, articlePage(a, business, services, articles)]));

await rm('dist', { recursive: true, force: true });
await mkdir('dist', { recursive: true });
// IndexNow ownership verification is supplied through the deployment environment.
// Keep its value out of source control and command output.
if (process.env.INDEXNOW_KEY) {
  if (!/^[a-f0-9]{32}$/i.test(process.env.INDEXNOW_KEY)) throw new Error('INDEXNOW_KEY must contain 32 hexadecimal characters');
  await writeFile(`dist/${process.env.INDEXNOW_KEY}.txt`, process.env.INDEXNOW_KEY, 'utf8');
}
await mkdir('dist/assets');


await cp('recovery-sharp-metal.webp', 'dist/assets/recovery-sharp-metal.webp');
for (const asset of ['recovery-sharp-metal-768-delivery-v1.webp','recovery-sharp-metal-1024-delivery-v1.webp']) await cp(asset, `dist/assets/${asset}`);
await cp('blog-images', 'dist/assets/blog', { recursive: true });
await cp('service-editorial', 'dist/assets/service-editorial', { recursive: true });
await cp('enhanced-black-honeycomb.webp', 'dist/assets/enhanced-black-honeycomb.webp');
await cp('closing-recovery-white-truck-clean.webp', 'dist/assets/closing-recovery-white-truck-clean.webp');
await cp('closing-recovery-truck.webp', 'dist/assets/closing-recovery-truck.webp');
for (const asset of ['hero-bugatti-recovery-960.webp','hero-bugatti-recovery-160.webp','closing-recovery-mask-768.webp']) await cp(asset, `dist/assets/${asset}`);
for (const file of ['service-honeycomb-slim-wide.webp', 'service-honeycomb-slim-mobile.webp']) await cp(file, `dist/assets/${file}`);
for (const file of ['hero-dubai-gwagon-night.webp', 'hero-dubai-gwagon-night-mobile.webp']) {
  await cp(file, `dist/assets/${file}`);
}
for (const width of [640, 1280]) {
  await cp(`hero-orange-recovery-${width}.webp`, `dist/assets/hero-orange-recovery-${width}.webp`);
  await cp(`hero-bugatti-recovery-${width}.webp`, `dist/assets/hero-bugatti-recovery-${width}.webp`);
}
await cp('header-dubai-skyline.webp', 'dist/assets/header-dubai-skyline.webp');
await cp('dubai-recovery-map.webp', 'dist/assets/dubai-recovery-map.webp');
await buildCoverageMap();
await cp('map-orange-white-box-hypercar.webp', 'dist/assets/map-orange-white-box-hypercar.webp');
await cp('map-orange-box-recovery.webp', 'dist/assets/map-orange-box-recovery.webp');
for (const file of ['truck-blue-porsche.webp', 'truck-black-lamborghini.webp', 'truck-black-ferrari.webp']) {
  await cp(file, `dist/assets/${file}`);
}
for (const file of [...brandWidths.map(width => `dcr-brand-${width}.webp`), 'dcr-master.svg', 'dcr-lockup-on-dark.svg', 'dcr-lockup-on-light.svg', 'dcr-lockup-monochrome.svg', 'dcr-symbol.svg', 'dcr-icon.svg']) {
  await cp(file, `dist/assets/${file}`);
}
const { markup: recoveryHero, mapMarkup: recoveryMap, motionSrc: heroMotionSrc } = await buildRecoveryHero({ callHref, whatsappHref });
const serviceTapeItems = services.map(([, title]) => `<li>${title}</li>`).join('');
const serviceTape = `<div class="service-tape">
  <div class="service-tape-window"><div class="service-tape-track">
    <ul aria-label="Recovery services">${serviceTapeItems}</ul>
    <ul aria-hidden="true">${serviceTapeItems}</ul>
  </div></div>
</div>`;
await cp('expressway.webp', 'dist/assets/expressway.webp');
await mkdir('dist/assets/recovery-scenes');
for (const [slug] of showcaseServices) for (const suffix of ['', '-360', '-640']) await cp(`recovery-scenes/${slug}${suffix}.webp`, `dist/assets/recovery-scenes/${slug}${suffix}.webp`);
await mkdir('dist/assets/service-cutouts-v2');
for (const [slug] of showcaseServices) {
  await cp(`service-cutouts-v2/${slug}.webp`, `dist/assets/service-cutouts-v2/${slug}.webp`);
}
await mkdir('dist/assets/service-art');
for (const name of ['overpass', 'skyline']) {
  const extension = 'webp';
  await cp(`service-${name}.${extension}`, `dist/assets/service-art/${name}.${extension}`);
}
await mkdir('dist/assets/standard-art');
for (const file of ['advantage-loading-540.webp', 'advantage-loading-960.webp', 'dubai-szr-840.webp', 'dubai-szr-1440.webp', 'night-540.webp', 'night-960.webp']) {
  await cp('section3-' + file, 'dist/assets/standard-art/' + file);
}
const assetUrls = {};
const homepageStyles = [];
const kineticScript = await build({ entryPoints: ['recovery-kinetic.js'], bundle: true, minify: true, write: false, legalComments: 'inline' });
for (const [name, extension] of [['design', 'css'], ['recovery-hero', 'css'], ['site', 'js'], ['recovery-kinetic', 'css'], ['recovery-kinetic', 'js'], ['recovery-feedback', 'css'], ['recovery-feedback', 'js'], ['recovery-stories', 'css'], ['recovery-stories', 'js'], ['theme', 'css']]) {
  let contents = name === 'recovery-kinetic' && extension === 'js'
    ? kineticScript.outputFiles[0].contents
    : await readFile(`${name}.${extension}`);
  if (extension === 'css') {
    const result = await transform(contents.toString(), { loader: 'css', minify: true });
    contents = result.code;
    homepageStyles.push(contents);
    if (name !== 'design' && name !== 'theme') continue;
  } else if (name === 'site') {
    const result = await transform(contents.toString(), { loader: 'js', minify: true });
    contents = result.code;
  }
  // Keep asset URLs and HTML fingerprints identical on Windows and Linux.
  if (extension === 'js') contents = Buffer.from(Buffer.from(contents).toString('utf8').replace(/\r\n?/g, '\n'));
  const version = createHash('sha256').update(contents).digest('hex').slice(0, 12);
  const url = `/assets/${name}.${version}.${extension}`;
  await writeFile('dist' + url, contents);
  assetUrls[`${name}.${extension}`] = url;
}
const homeCSS = homepageStyles.join('\n');
const homepageAssets = `
<link rel="preload" href="/assets/hero-space-grotesk.woff2" as="font" type="font/woff2" crossorigin>
<link rel="preload" href="/assets/hero-instrument-sans.woff2" as="font" type="font/woff2" crossorigin>
<link rel="modulepreload" href="${heroMotionSrc}" fetchpriority="low">
<meta name="stories-motion" content="${assetUrls['recovery-stories.js']}"><meta name="hero-motion" content="${heroMotionSrc}"><meta name="kinetic-motion" content="${assetUrls['recovery-kinetic.js']}"><meta name="feedback-motion" content="${assetUrls['recovery-feedback.js']}"><style>${homeCSS}</style>`;
for (const [path, title, description, content] of pages) {
  const directory = `dist${path}`;
  await mkdir(directory, { recursive: true });
  const canonical = business.domain + path;
  await writeFile(directory + 'index.html', `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="color-scheme" content="light"><title>${escapeHtml(path === '/' || (title + ' | ' + name).length > 60 ? title : title + ' | ' + name)}</title><meta name="description" content="${escapeHtml(description)}">${seoHead(path, title, description, business, services, articles.find(a => path === `/blogs/${a.slug}/`))}<meta name="robots" content="${indexable ? 'index,follow' : 'noindex,nofollow'}"><link rel="canonical" href="${canonical}"><link rel="icon" href="/assets/dcr-icon.svg" type="image/svg+xml" sizes="any"><script src="${assetUrls['site.js']}" defer></script>${path === '/' ? homepageAssets : `<link rel="preload" href="/assets/header-dubai-skyline.webp" as="image" type="image/webp" fetchpriority="high"><link rel="stylesheet" href="${assetUrls['design.css']}"><link rel="stylesheet" href="${assetUrls['theme.css']}">`}${path.startsWith('/blogs/') ? blogStyles : ''}</head><body class="has-site-video has-recovery-wallpaper${path === '/' ? ' is-home' : ''}"><a class="skip" href="#main">Skip to content</a><header><div class="wrap header-inner">${brand('header')}<nav class="desktop-nav" aria-label="Main">${mainNav}</nav><details class="mobile-menu"><summary>${enquiryIcon('menu')}<span>Menu</span></summary><nav aria-label="Main">${mainNav}</nav></details></div></header><main id="main"${path === '/' ? '' : ' class="wallpaper-content"'}>${path === '/' ? content.replace('<!-- recovery-hero -->', serviceTape + recoveryHero).replace('<!-- recovery-map -->', recoveryMap) : content}</main><footer class="wrap">${brand('footer')}<div class="footer-links"><a href="/services/">Services</a><a href="/contact/">Contact</a><a href="/areas/">Dubai pickups</a><a href="/car-recovery-price-dubai/">Recovery prices</a><a href="/blogs/">Blogs</a><a href="/privacy/">Privacy</a><a href="/terms/">Terms</a><a href="/disclaimer/">Disclaimer</a>${emailNav}</div>${footerContacts}</footer><aside class="mobile-actions" aria-label="Recovery actions">${directContact}</aside></body></html>`);
}
await writeFile('dist/robots.txt', indexable ? `User-agent: *\nAllow: /\nSitemap: ${business.domain}/sitemap.xml\n` : 'User-agent: *\nAllow: /\n');
const llmsServices = services.map(([slug, name, text]) => `- [${name} in Dubai](${business.domain}/services/${slug}/): ${text}`).join('\n');
await writeFile('dist/llms.txt', `# ${business.name}\n\n> Car towing, recovery and roadside assistance enquiries for vehicle pickups inside the Dubai emirate (urban, rural and desert areas), UAE. Open 24/7 by phone and WhatsApp. The business does not operate outside Dubai and does not publish fixed prices: customers call for a quote.\n\nPhone and WhatsApp: ${business.phone}\nEmail: ${business.email}\nWebsite: ${business.domain}/\n\n## Services\n${llmsServices}\n\n## Key pages\n- [Dubai service area and pickup access](${business.domain}/areas/)\n- [Request a quote](${business.domain}/car-recovery-price-dubai/)\n- [Recovery guides](${business.domain}/blogs/)\n- [Contact](${business.domain}/contact/)\n`);
await writeFile('dist/sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${pages.map(([path]) => { const modified = pageLastModified(path, articles); return `<url><loc>${business.domain}${path}</loc>${modified ? `<lastmod>${modified}</lastmod>` : ''}</url>`; }).join('')}</urlset>`);
console.log(`Built ${pages.length} pages for ${business.domain}`);

const newRecoveryGuides = articles.filter(a => a.indexingBatch === 'december-recovery-expansion');
await writeFile('dist/sitemap-new-recovery-guides.xml', `<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${newRecoveryGuides.map(a => `<url><loc>${business.domain}/blogs/${a.slug}/</loc><lastmod>${pageLastModified(`/blogs/${a.slug}/`, articles)}</lastmod></url>`).join('')}</urlset>`);

await writeFile('dist/sitemap-dubai-community-guide.xml', `<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"><url><loc>${business.domain}/blogs/whole-dubai-car-recovery-community-directory/</loc><lastmod>2026-12-01</lastmod></url></urlset>`);
