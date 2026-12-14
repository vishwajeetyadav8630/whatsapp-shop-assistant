import { formatRupees, menuText } from './config.js';

const INTENTS = [
  { name: 'delivery', words: ['delivery', 'deliver', 'pahunch', 'ghar', 'home', 'courier'] },
  { name: 'address', words: ['address', 'location', 'kaha', 'kahan', 'pata', 'shop kaha', 'dukan kaha'] },
  { name: 'hours', words: ['timing', 'time', 'open', 'khula', 'khulti', 'khulta', 'khulte', 'band', 'close', 'kab', 'hours', 'baje'] },
  { name: 'payment', words: ['upi', 'cash', 'payment', 'pay', 'cod', 'online'] },
  { name: 'human', words: ['baat', 'owner', 'dukandar', 'dukaan malik', 'call', 'complaint', 'manager', 'insan'] },
  { name: 'order', words: ['order', 'chahiye', 'chahiy', 'book', 'lena', 'buy', 'pack', 'de do'] },
  { name: 'menu', words: ['price', 'rate', 'kitna', 'kitne', 'menu', 'rate list', 'cost', 'charges', 'bhav'] },
  { name: 'greeting', words: ['hi', 'hello', 'hey', 'namaste', 'namaskar', 'hlo', 'salaam'] }
];

function detect(text) {
  const t = text.toLowerCase().replace(/[^a-z0-9\u20b9\s]/g, ' ');
  const words = new Set(t.split(/\s+/).filter(Boolean));
  for (const intent of INTENTS) {
    const hit = intent.words.some((w) => (w.includes(' ') ? t.includes(w) : words.has(w)));
    if (hit) return intent.name;
  }
  return null;
}

function quantityFor(text, item) {
  const t = text.toLowerCase();
  const key = item.toLowerCase().split(' ')[0];
  const at = t.indexOf(key);
  if (at === -1) return 0;
  const near = t.slice(Math.max(0, at - 12), at + key.length + 12);
  const match = near.match(/(\d+)\s*(kg|kilo|kilos|box|boxes|pack|packet)?/);
  if (!match) return 1;
  const qty = Number(match[1]);
  return qty > 0 && qty <= 50 ? qty : 1;
}

function findItems(text, business) {
  return business.menu
    .map((row) => ({ ...row, qty: quantityFor(text, row.item) }))
    .filter((row) => row.qty > 0);
}

function orderSummary(draft, business) {
  const lines = draft.items.map(
    (row) => `${row.qty} x ${row.item} (${formatRupees(row.price * row.qty)})`
  );
  const items = draft.items.reduce((sum, row) => sum + row.price * row.qty, 0);
  const delivery = business.delivery.available && items < business.delivery.freeAbove
    ? business.delivery.fee
    : 0;
  return {
    lines,
    items,
    delivery,
    total: items + delivery
  };
}

export function createAssistant(business, hooks = {}) {
  const onOrder = hooks.onOrder ?? (() => {});
  const onEscalate = hooks.onEscalate ?? (() => {});

  return function reply(session, text) {
    const clean = String(text ?? '').trim();
    if (!clean) return { messages: ['Kuch likhiye, main sun raha hoon.'] };

    if (session.stage === 'name') {
      session.draft.name = clean;
      session.stage = 'phone';
      return { messages: ['Dhanyavaad ' + clean + ' ji. Order confirm karne ke liye aapka mobile number bata dijiye.'] };
    }

    if (session.stage === 'phone') {
      const digits = clean.replace(/\D/g, '');
      if (digits.length < 10) {
        return { messages: ['Number 10 digit ka hona chahiye. Dobara bhej dijiye.'] };
      }
      session.draft.phone = digits.slice(-10);
      session.stage = 'idle';
      const summary = orderSummary(session.draft, business);
      const order = {
        at: new Date().toISOString(),
        name: session.draft.name,
        phone: session.draft.phone,
        items: session.draft.items.map((row) => ({ item: row.item, qty: row.qty, price: row.price })),
        itemsTotal: summary.items,
        deliveryFee: summary.delivery,
        total: summary.total
      };
      session.draft = {};
      onOrder(order);
      return {
        order,
        messages: [
          `Order note ho gaya:\n${summary.lines.join('\n')}`,
          `Items: ${formatRupees(summary.items)}` +
            (summary.delivery ? `\nDelivery: ${formatRupees(summary.delivery)}` : '\nDelivery: free') +
            `\nTotal: ${formatRupees(summary.total)}`,
          `${business.name} aapko ${order.phone} par call karke confirm karega. Payment: ${business.payment.join(' ya ')}.`
        ]
      };
    }

    const intent = detect(clean);

    if (intent === 'greeting') {
      return {
        messages: [
          `Namaste! ${business.name} mein aapka swagat hai.\nRate, timing, delivery ya order - jo poochhna hai poochh lijiye.`
        ]
      };
    }

    if (intent === 'menu') {
      return { messages: [menuText(business), `Minimum order ${formatRupees(business.minOrder)}.`] };
    }

    if (intent === 'hours') {
      return { messages: [`${business.name} khulta hai: ${business.hours}.`] };
    }

    if (intent === 'delivery') {
      const d = business.delivery;
      if (!d.available) return { messages: ['Abhi home delivery nahi hai, dukaan se le jaana hoga.'] };
      return {
        messages: [
          `Haan, ${d.radiusKm} km tak delivery hai.`,
          `Charge ${formatRupees(d.fee)} hai, ${formatRupees(d.freeAbove)} se upar free.`,
          `Aaj ka order ${d.cutoff} tak hi same day jaayega.`
        ]
      };
    }

    if (intent === 'address') {
      return { messages: [`Pata: ${business.address}.`, `Timing: ${business.hours}.`] };
    }

    if (intent === 'payment') {
      return { messages: [`Payment: ${business.payment.join(' ya ')}.`] };
    }

    if (intent === 'human') {
      onEscalate({ at: new Date().toISOString(), message: clean });
      return { messages: ['Theek hai, maine dukaandaar ko bhej diya hai. Wo thodi der mein khud reply karenge.'] };
    }

    if (intent === 'order') {
      const items = findItems(clean, business);
      if (items.length === 0) {
        session.stage = 'ordering';
        return {
          messages: [
            'Zaroor. Kya kya chahiye? Naam aur quantity likh dijiye, jaise: "2 kg kaju katli".',
            menuText(business)
          ]
        };
      }
      session.draft = { items };
      session.stage = 'name';
      const summary = orderSummary(session.draft, business);
      return {
        messages: [
          `Note kar liya:\n${summary.lines.join('\n')}`,
          `Total ${formatRupees(summary.total)}${summary.delivery ? ` (delivery ${formatRupees(summary.delivery)} included)` : ''}.`,
          'Aapka naam bata dijiye.'
        ]
      };
    }

    if (session.stage === 'ordering') {
      const items = findItems(clean, business);
      if (items.length > 0) {
        session.draft = { items };
        session.stage = 'name';
        const summary = orderSummary(session.draft, business);
        return {
          messages: [
            `Note kar liya:\n${summary.lines.join('\n')}`,
            `Total ${formatRupees(summary.total)}${summary.delivery ? ` (delivery ${formatRupees(summary.delivery)} included)` : ''}.`,
            'Aapka naam bata dijiye.'
          ]
        };
      }
    }

    onEscalate({ at: new Date().toISOString(), message: clean });
    return {
      messages: [
        'Ye sawaal main pakka nahi bata pa raha, isliye dukaandaar ko bhej diya hai.',
        'Rate, timing, delivery, pata ya order - inme se kuch poochhna ho to bata dijiye.'
      ]
    };
  };
}
