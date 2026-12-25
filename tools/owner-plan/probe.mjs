import { randomInt } from 'node:crypto'
import { crc32, deflateSync } from 'node:zlib'
import { PlanFault } from './identity.mjs'
import { infer, payload } from './plan.mjs'

const colors = ['red', 'green', 'blue']
function number(value) {
  const bytes = Buffer.alloc(4)
  bytes.writeUInt32BE(value)
  return bytes
}
function chunk(type, data = Buffer.alloc(0)) {
  const bytes = Buffer.concat([Buffer.from(type), data])
  return Buffer.concat([number(data.length), bytes, number(crc32(bytes))])
}
function swatch(channel) {
  const side = 96
  const scan = Buffer.alloc(1 + side * 3)
  for (let x = 0; x < side; x++) scan[1 + x * 3 + channel] = 255
  const png = Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk('IHDR', Buffer.concat([number(side), number(side), Buffer.from([8, 2, 0, 0, 0])])),
    chunk('IDAT', deflateSync(Buffer.concat(Array(side).fill(scan)))),
    chunk('IEND'),
  ])
  return 'data:image/png;base64,' + png.toString('base64')
}

// A single real request checks both capabilities. Only the server chooses the inputs.
export async function checkModel(credential, model, signal, request) {
  const a = randomInt(10, 50)
  const b = randomInt(10, 50)
  const channel = randomInt(colors.length)
  const task = {
    kind: 'extraction',
    messages: [
      {
        role: 'user',
        content: [
          {
            type: 'text',
            text:
              'Return only JSON with two fields. Set sum to the integer result of ' +
              a +
              ' + ' +
              b +
              ' and color to the solid image color, one of red, green, blue.',
          },
          { type: 'image_url', image_url: { url: swatch(channel) } },
        ],
      },
    ],
  }
  const { value, usage } = await infer(credential, payload('life', task, model), signal, request, true)
  if (value.sum !== a + b || value.color !== colors[channel]) throw new PlanFault('probe_mismatch', 422)
  return { sum: value.sum, operands: [a, b], color: value.color, totalTokens: usage.totalTokens }
}

export async function checkFamilyText(credential, model, signal, request) {
  const a = randomInt(2, 10),
    b = randomInt(2, 10)
  const task = {
    kind: 'lesson',
    messages: [
      {
        role: 'user',
        content:
          'A bunny has ' +
          a +
          ' red blocks and finds ' +
          b +
          ' blue blocks. Return only a JSON object with integer sum (total blocks) and blue (blue blocks).',
      },
    ],
  }
  const { value, usage } = await infer(credential, payload('family', task, model), signal, request, true)
  if (value.sum !== a + b || value.blue !== b) throw new PlanFault('probe_mismatch', 422)
  return { operands: [a, b], sum: value.sum, totalTokens: usage.totalTokens }
}
