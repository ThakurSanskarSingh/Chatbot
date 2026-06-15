import readline from 'node:readline/promises';
import { createInitialMessages, processUserMessage } from './chatService.js';

const messages = createInitialMessages();

async function main() {
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout });

  while (true) {
    const question = await rl.question('You: ');
    if (question === 'bye') break;

    const { reply } = await processUserMessage(messages, question);
    console.log(`Assistant: ${reply}`);
  }

  rl.close();
}

main();
