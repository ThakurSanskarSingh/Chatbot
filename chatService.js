import dotenv from 'dotenv';
import Groq from 'groq-sdk';
import { tavily } from '@tavily/core';

dotenv.config();

if (!process.env.GROQ_API_KEY) {
  throw new Error('GROQ_API_KEY is missing in .env');
}

if (!process.env.TAVILY_API_KEY) {
  throw new Error('TAVILY_API_KEY is missing in .env');
}

const tvly = tavily({ apiKey: process.env.TAVILY_API_KEY });
const groq = new Groq({ apiKey: process.env.GROQ_API_KEY });
const MAX_TOOL_ROUNDS = 5;

const TOOLS = [
  {
    type: 'function',
    function: {
      name: 'webSearch',
      description: 'Search the web for real time and latest data based on the query',
      parameters: {
        type: 'object',
        properties: {
          query: {
            type: 'string',
            description: 'The query to search the web for',
          },
        },
        required: ['query'],
      },
    },
  },
];

export function createInitialMessages() {
  return [
    {
      role: 'system',
      content: `You are a helpful assistant that can answer questions and help with tasks. Keep your answers short and concise.
If you know the answer to a question, answer it directly in plain English.
If the answer requires real-time, local, or up-to-date information, or if you don't know the answer, use the available tools.
You have access to the following tools:
- webSearch: Search the web for real time and latest data based on the query
When tool results contain sources:
- cite them in the final response.
- mention source links at the end.

Decide when to use your own knowledge and when to use the tool.
Do not mention the tool unless needed.

If web search fails or returns an error, do not retry it. Answer with your best knowledge instead.

Current date and Time : ${new Date().toUTCString()}`,
    },
  ];
}

async function webSearch(query) {
  if (!query?.trim()) {
    throw new Error('Search query is missing');
  }

  try {
    const searchRes = await tvly.search(query.trim());

    if (!searchRes.results?.length) {
      return JSON.stringify({ content: 'No results found.', sources: '' });
    }

    const content = searchRes.results.map((r) => r.content).join('\n');
    const sources = searchRes.results
      .map((r, i) => `${i + 1}. ${r.title}\n${r.url}`)
      .join('\n\n');

    return JSON.stringify({ content, sources });
  } catch (error) {
    const message = error?.message || 'Web search failed';
    if (message.includes('AggregateError') || message.includes('fetch failed')) {
      throw new Error('Web search is unavailable. Check your internet connection and Tavily API key.');
    }
    throw new Error(message);
  }
}

function normalizeAssistantMessage(message) {
  const normalized = {
    role: 'assistant',
    content: message.content ?? null,
  };

  if (message.tool_calls?.length) {
    normalized.tool_calls = message.tool_calls;
  }

  return normalized;
}

function getAssistantReply(message) {
  return message.content || message.reasoning || 'No response generated.';
}

function parseToolArguments(rawArgs) {
  try {
    return JSON.parse(rawArgs || '{}');
  } catch {
    throw new Error('Model returned invalid tool arguments');
  }
}

async function runToolCall(tool) {
  const funcName = tool.function.name;
  const funcArgs = parseToolArguments(tool.function.arguments);

  if (funcName === 'webSearch') {
    return {
      searchedWeb: true,
      content: await webSearch(funcArgs.query),
    };
  }

  return {
    searchedWeb: false,
    content: JSON.stringify({ error: `Unknown tool: ${funcName}` }),
  };
}

export async function processUserMessage(messages, userContent) {
  messages.push({ role: 'user', content: userContent });

  let searchedWeb = false;
  let toolRound = 0;

  while (toolRound < MAX_TOOL_ROUNDS) {
    toolRound += 1;

    const res = await groq.chat.completions.create({
      model: 'openai/gpt-oss-120b',
      messages,
      tools: TOOLS,
      tool_choice: 'auto',
    });

    const assistantMessage = res.choices[0].message;
    messages.push(normalizeAssistantMessage(assistantMessage));

    const toolCalls = assistantMessage.tool_calls;
    if (!toolCalls?.length) {
      return {
        reply: getAssistantReply(assistantMessage),
        searchedWeb,
      };
    }

    for (const tool of toolCalls) {
      try {
        const { searchedWeb: didSearch, content } = await runToolCall(tool);
        if (didSearch) searchedWeb = true;

        messages.push({
          tool_call_id: tool.id,
          role: 'tool',
          content,
        });
      } catch (error) {
        console.error(`Tool ${tool.function.name} failed:`, error.message);
        messages.push({
          tool_call_id: tool.id,
          role: 'tool',
          content: JSON.stringify({
            error: error.message || 'Tool execution failed',
          }),
        });
      }
    }
  }

  const finalRes = await groq.chat.completions.create({
    model: 'openai/gpt-oss-120b',
    messages,
  });

  return {
    reply: getAssistantReply(finalRes.choices[0].message),
    searchedWeb,
  };
}
