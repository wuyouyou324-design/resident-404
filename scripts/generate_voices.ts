import 'dotenv/config';
import fs from 'node:fs/promises';
import path from 'node:path';
import { GoogleGenAI } from '@google/genai';

const apiKey = process.env.GEMINI_API_KEY;
if (!apiKey) {
  console.error('Missing GEMINI_API_KEY in environment.');
  process.exit(1);
}

const audioAi = new GoogleGenAI({
  apiKey,
  apiVersion: 'v1beta',
  httpOptions: {
    headers: {
      'User-Agent': 'aistudio-build',
    },
  },
});

interface VoiceLine {
  id: string;
  filename: string;
  speaker: 'grandma' | 'chen' | 'stranger';
  voice: string;
  style: string;
  text: string;
}

const LINES: VoiceLine[] = [
  // ===== 管理員：陳伯（陳建宏）=====
  {
    id: 'chen_ch1',
    filename: 'chen_ch1.wav',
    speaker: 'chen',
    voice: 'Charon',
    style:
      'Elderly Taiwanese apartment caretaker in his late 60s, speaking Traditional Mandarin with a gentle, weary, slightly raspy low voice. Calm, polite, understated caution, slow natural pacing.',
    text: '林太太的孫子吧？402 鑰匙在信箱裡。整理完早點睡，這棟房子晚上安靜，別隨便替人開門。',
  },
  {
    id: 'chen_ch2',
    filename: 'chen_ch2.wav',
    speaker: 'chen',
    voice: 'Charon',
    style:
      'Elderly Taiwanese apartment caretaker in his late 60s, speaking Traditional Mandarin with a low, guarded, slightly evasive and uneasy voice. Brief hesitation before dismissing the question.',
    text: '404？……你聽錯了吧。我們這棟只有到 403。普渡的事過去很久了，別一直往舊紙堆裡翻。',
  },
  {
    id: 'chen_ch3',
    filename: 'chen_ch3.wav',
    speaker: 'chen',
    voice: 'Charon',
    style:
      'Elderly Taiwanese apartment caretaker in his late 60s, speaking Traditional Mandarin in a quiet, startled yet restrained voice. Terse, worried warning after a brief pause.',
    text: '你怎麼把水塔門打開了？……既然走進去，記得別在樓梯間停太久。',
  },
  {
    id: 'chen_ch4',
    filename: 'chen_ch4.wav',
    speaker: 'chen',
    voice: 'Charon',
    style:
      'Elderly Taiwanese apartment caretaker in his late 60s, speaking Traditional Mandarin in a hushed, burdened, resigned voice. Carrying a heavy old promise, slow measured pacing.',
    text: '你上去過水塔那裡了？……秀琴太太留的東西，我答應過她不再多說。你問我，我也只能講到這裡。',
  },
  {
    id: 'chen_ch5',
    filename: 'chen_ch5.wav',
    speaker: 'chen',
    voice: 'Charon',
    style:
      'Elderly Taiwanese apartment caretaker in his late 60s, speaking Traditional Mandarin in a very quiet, somber, gently urging voice. Quiet finality, unhurried.',
    text: '……要是門已經打開了，想離開就去解除鐵捲門鎖栓吧。留在這裡，不會比較好。',
  },

  // ===== 外婆：林秀琴 =====
  {
    id: 'grandma_tape_1998',
    filename: 'grandma_tape_1998.wav',
    speaker: 'grandma',
    voice: 'Kore',
    style:
      'Elderly Taiwanese grandmother in her mid 70s, speaking Traditional Mandarin softly as if recording a secret cassette tape message for her grandson late at night. Warm, intimate, slightly trembling with quiet dread, slow thoughtful pauses.',
    text: '佑安，如果你回來幫我收東西……這棟房子晚上安靜得不太對勁。1998 年以後，有些人看起來跟以前一模一樣，但走起路來不會轉頭，講話也不會換氣。……陳伯什麼都記得，只是他不願意講。',
  },
  {
    id: 'grandma_rooftop_tape',
    filename: 'grandma_rooftop_tape.wav',
    speaker: 'grandma',
    voice: 'Kore',
    style:
      'Elderly Taiwanese grandmother in her mid 70s, speaking Traditional Mandarin on an old weathered cassette tape. Hushed, fragile, fearful, slightly breathless with quiet unease, slow pacing trailing off nervously at the end.',
    text: '我以為只要把那扇門封起來，就不會再有人進去了。可是每年普渡的時候，供桌上總是多一副碗筷。陳先生說，那不是給活人吃的。我不敢再問了。',
  },
  {
    id: 'grandma_loop4',
    filename: 'grandma_loop4.wav',
    speaker: 'grandma',
    voice: 'Kore',
    style:
      'Elderly Taiwanese grandmother in her mid 70s, speaking Traditional Mandarin in a very soft, warm yet eerie distant whisper emerging from darkness. Slow, gentle, deeply bittersweet relief.',
    text: '你終於上來了。',
  },

  // ===== 凌晨 02:17 門外的陌生男子 =====
  {
    id: 'stranger_knock_217',
    filename: 'stranger_knock_217.wav',
    speaker: 'stranger',
    voice: 'Fenrir',
    style:
      'Adult Taiwanese man speaking Traditional Mandarin late at night through a closed apartment door. Quiet, eerily polite, strangely flat and unhurried, slightly hollow and unnatural cadence as if imitating how living people ask a question. A brief eerie pause after the opening word.',
    text: '請問……這裡是 404 號嗎？',
  },
];

const MODEL = 'gemini-3.8-flash-tts';
const OUT_DIR = path.resolve(process.cwd(), 'public/audio');

async function generateOne(line: VoiceLine): Promise<{ filename: string; bytes: number }> {
  const interaction = await audioAi.interactions.create({
    model: MODEL,
    input: [
      {
        type: 'text',
        text: line.text,
        annotations: [
          {
            type: 'speech_metadata',
            style: line.style,
          },
        ],
      },
    ],
    response_format: { type: 'audio' },
    generation_config: {
      speech_config: [
        {
          language: 'zh-TW',
          voice: line.voice,
        },
      ],
    },
    store: false,
  });

  const audio = interaction.output_audio;
  if (!audio?.data) {
    throw new Error(`No output_audio returned for ${line.id} (status=${interaction.status})`);
  }

  const wavBuffer = Buffer.from(audio.data, 'base64');
  const outPath = path.join(OUT_DIR, line.filename);
  await fs.writeFile(outPath, wavBuffer);
  return { filename: line.filename, bytes: wavBuffer.length };
}

async function main() {
  await fs.mkdir(OUT_DIR, { recursive: true });
  const only = process.argv.slice(2);
  const targets = only.length > 0 ? LINES.filter((l) => only.includes(l.id)) : LINES;

  console.log(`Generating ${targets.length} voice files with ${MODEL} -> ${OUT_DIR}`);
  for (const line of targets) {
    let lastErr: unknown;
    for (let attempt = 1; attempt <= 2; attempt++) {
      try {
        const res = await generateOne(line);
        console.log(`  OK  ${res.filename} (${(res.bytes / 1024).toFixed(1)} KB)`);
        lastErr = null;
        break;
      } catch (err) {
        lastErr = err;
        console.warn(`  RETRY ${line.id} (attempt ${attempt}):`, err instanceof Error ? err.message : err);
        await new Promise((r) => setTimeout(r, 1500));
      }
    }
    if (lastErr) {
      throw lastErr;
    }
  }
  console.log('Done.');
}

main().catch((err) => {
  console.error('Voice generation failed:', err);
  process.exit(1);
});
