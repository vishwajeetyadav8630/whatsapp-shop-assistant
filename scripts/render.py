import json, os, textwrap, subprocess
from PIL import Image, ImageDraw, ImageFont

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
FONT = '/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf'
BOLD = '/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf'
BODY, BOLD_F = 17, 17
f_body = ImageFont.truetype(FONT, BODY)
f_bold = ImageFont.truetype(BOLD, BOLD_F)
f_small = ImageFont.truetype(FONT, 13)
f_head = ImageFont.truetype(BOLD, 20)
f_title = ImageFont.truetype(BOLD, 40)

GREEN = (7, 94, 84)
BG = (229, 221, 213)
IN_BG = (255, 255, 255)
OUT_BG = (220, 248, 198)
DARK = (17, 27, 33)

data = json.load(open(os.path.join(ROOT, 'media', 'transcript.json')))
turns = data['turns']
orders = data['orders']

W, H = 420, 760
PAD = 14
MAXW = int(W * 0.82) - 20

def wrap(text):
    lines = []
    for raw in text.split('\n'):
        if not raw:
            lines.append('')
            continue
        lines.extend(textwrap.wrap(raw, width=34) or [''])
    return lines

def bubble(draw, x, y, text, outgoing):
    lines = wrap(text)
    w = max(draw.textlength(l, font=f_body) for l in lines) + 20
    h = len(lines) * 23 + 14
    fill = OUT_BG if outgoing else IN_BG
    draw.rounded_rectangle([x, y, x + w, y + h], radius=8, fill=fill)
    ty = y + 7
    for line in lines:
        draw.text((x + 10, ty), line, font=f_body, fill=(20, 20, 20))
        ty += 23
    return h

def build_messages():
    msgs = []
    for turn in turns:
        msgs.append(('user', turn['user']))
        for line in turn['bot']:
            msgs.append(('bot', line))
    return msgs

def chat_frame(msgs, upto, headline=None):
    img = Image.new('RGB', (W, H), BG)
    draw = ImageDraw.Draw(img)
    draw.rectangle([0, 0, W, 64], fill=GREEN)
    draw.ellipse([12, 12, 52, 52], fill=(18, 140, 126))
    draw.text((23, 21), 'SS', font=f_bold, fill=(255, 255, 255))
    draw.text((62, 14), 'Sharma Sweets', font=f_head, fill=(255, 255, 255))
    draw.text((62, 40), 'online - replies instantly', font=f_small, fill=(220, 235, 230))

    heights = []
    for kind, text in msgs[:upto]:
        lines = wrap(text)
        heights.append(len(lines) * 23 + 14)
    avail = H - 64 - 96
    total = sum(heights) + 8 * len(heights)
    offset = max(0, total - avail)
    y = 64 + 10 - offset
    for (kind, text), h in zip(msgs[:upto], heights):
        if y + h < 70:
            y += h + 8
            continue
        if kind == 'user':
            lines = wrap(text)
            w = max(draw.textlength(l, font=f_body) for l in lines) + 20
            bubble(draw, W - PAD - w, y, text, True)
        else:
            bubble(draw, PAD, y, text, False)
        y += h + 8
    draw.rectangle([0, H - 96, W, H], fill=(240, 240, 240))
    draw.text((PAD, H - 92), 'Demo shop. Sample prices. Nothing is sent to WhatsApp.', font=f_small, fill=(80, 80, 80))
    draw.rounded_rectangle([PAD, H - 64, W - PAD, H - 20], radius=22, fill=(255, 255, 255))
    draw.text((PAD + 14, H - 55), 'Type a message', font=f_body, fill=(140, 140, 140))
    draw.ellipse([W - 60, H - 62, W - 20, H - 22], fill=(37, 211, 102))
    return img

def owner_frame():
    img = Image.new('RGB', (W, H), (245, 246, 248))
    draw = ImageDraw.Draw(img)
    draw.rectangle([0, 0, W, 64], fill=GREEN)
    draw.text((16, 20), 'Owner inbox - orders taken', font=f_head, fill=(255, 255, 255))
    y = 84
    for order in orders:
        draw.rounded_rectangle([12, y, W - 12, y + 150], radius=10, fill=(255, 255, 255))
        draw.text((24, y + 12), order['name'], font=f_head, fill=(20, 20, 20))
        draw.text((24, y + 40), order['phone'], font=f_body, fill=(60, 60, 60))
        yy = y + 66
        for item in order['items']:
            draw.text((24, yy), f"{item['qty']} x {item['item']}", font=f_body, fill=(40, 40, 40))
            yy += 22
        draw.text((24, y + 118), f"Total ₹{order['total']:,}", font=f_bold, fill=GREEN)
        y += 162
    draw.text((16, y + 8), 'Saved by the assistant while the shop was closed.', font=f_small, fill=(90, 90, 90))
    return img

msgs = build_messages()
shots = {
    'chat-1-menu.png': chat_frame(msgs, 6),
    'chat-2-order.png': chat_frame(msgs, 11),
    'chat-3-handoff.png': chat_frame(msgs, len(msgs)),
    'owner-orders.png': owner_frame(),
}
for name, img in shots.items():
    img.save(os.path.join(ROOT, 'screenshots', name))

# ---- video ----
frames_dir = '/tmp/wa_frames'
os.makedirs(frames_dir, exist_ok=True)
for f in os.listdir(frames_dir):
    os.remove(os.path.join(frames_dir, f))

VW, VH = 1280, 720
FPS = 2
SCHEDULE = []  # (time, index into msgs)
t = 4.0
for i, (kind, _) in enumerate(msgs):
    SCHEDULE.append((t, i + 1))
    t += 1.4 if kind == 'bot' else 3.6
total_time = t + 9

PHONE_H = 660
PHONE_W = int(W * PHONE_H / H)
PHONE_X = VW - PHONE_W - 70
PHONE_Y = (VH - PHONE_H) // 2
COL_X = 60
COL_W = 34

def caption(draw, lines, top, font, fill):
    y = top
    for line in lines:
        draw.text((COL_X, y), line, font=font, fill=fill)
        y += 30

def video_frame(count, end_card=False):
    canvas = Image.new('RGB', (VW, VH), DARK)
    phone = chat_frame(msgs, count).resize((PHONE_W, PHONE_H), Image.LANCZOS)
    canvas.paste(phone, (PHONE_X, PHONE_Y))
    draw = ImageDraw.Draw(canvas)
    draw.text((COL_X, 110), 'WhatsApp shop', font=f_title, fill=(255, 255, 255))
    draw.text((COL_X, 158), 'assistant', font=f_title, fill=(255, 255, 255))
    caption(draw, textwrap.wrap('A customer messages after closing time. The assistant answers from the shop menu and takes the order with name and number.', COL_W),
            220, f_head, (150, 205, 195))
    draw.text((COL_X, 340), 'Demo shop. Sample prices. Real transcript.', font=f_small, fill=(120, 120, 120))
    if end_card:
        caption(draw, textwrap.wrap('The shop owner opens the app and sees the order: name, number, items, total.', COL_W),
                400, f_head, (255, 255, 255))
        draw.text((COL_X, 500), 'Setup and contact: see README', font=f_small, fill=(120, 120, 120))
    return canvas

count = 0
idx = 0
frame_no = 0
while frame_no < int(total_time * FPS):
    now = frame_no / FPS
    while idx < len(SCHEDULE) and SCHEDULE[idx][0] <= now:
        count = SCHEDULE[idx][1]
        idx += 1
    video_frame(count).save(os.path.join(frames_dir, f'f{frame_no:04d}.png'))
    frame_no += 1

for _ in range(int(6 * FPS)):
    video_frame(len(msgs), end_card=True).save(os.path.join(frames_dir, f'f{frame_no:04d}.png'))
    frame_no += 1

subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-framerate', str(FPS),
                '-i', os.path.join(frames_dir, 'f%04d.png'),
                '-vf', 'scale=1280:720,fps=24', '-c:v', 'libx264', '-pix_fmt', 'yuv420p',
                '-crf', '23', os.path.join(ROOT, 'media', 'demo.mp4')], check=True)

subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-framerate', '1',
                '-i', os.path.join(frames_dir, 'f%04d.png'),
                '-vf', 'scale=640:-1:flags=lanczos,split[a][b];[a]palettegen[p];[b][p]paletteuse',
                os.path.join(ROOT, 'media', 'demo.gif')], check=True)

print('screenshots:', os.listdir(os.path.join(ROOT, 'screenshots')))
print('media:', os.listdir(os.path.join(ROOT, 'media')))
