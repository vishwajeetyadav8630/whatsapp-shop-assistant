const GRAPH = 'https://graph.facebook.com/v21.0';

export function whatsappReady() {
  return Boolean(process.env.WHATSAPP_TOKEN && process.env.WHATSAPP_PHONE_ID);
}

export async function sendText(to, body) {
  if (!whatsappReady()) {
    return { sent: false, reason: 'WHATSAPP_TOKEN or WHATSAPP_PHONE_ID is not set' };
  }
  const response = await fetch(`${GRAPH}/${process.env.WHATSAPP_PHONE_ID}/messages`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${process.env.WHATSAPP_TOKEN}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({
      messaging_product: 'whatsapp',
      to,
      type: 'text',
      text: { body }
    })
  });
  if (!response.ok) {
    return { sent: false, reason: await response.text() };
  }
  return { sent: true, data: await response.json() };
}
