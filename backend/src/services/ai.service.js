const { GoogleGenAI } = require("@google/genai");
const { z } = require("zod");
const { zodToJsonSchema } = require("zod-to-json-schema");
const puppeteer = require("puppeteer");
const  planConfig = require("./planConfig");

// for validate by zod to kaise data hona chaiye ai ka
const interviewReportSchema = z.object({
  matchScore: z
    .number()
    .describe(
      "A score between 0 and 100 indicating how well the candidate's profile matches the job describe",
    ),
  technicalQuestions: z
    .array(
      z.object({
        question: z
          .string()
          .describe("The technical question can be asked in the interview"),
        intention: z
          .string()
          .describe("The intention of interviewer behind asking this question"),
        answer: z
          .string()
          .describe(
            "How to answer this question, what points to cover, what approach to take etc.",
          ),
      }),
    )
    .describe(
      "Technical questions that can be asked in the interview along with their intention and how to answer them",
    ),
  behavioralQuestions: z
    .array(
      z.object({
        question: z
          .string()
          .describe("The technical question can be asked in the interview"),
        intention: z
          .string()
          .describe("The intention of interviewer behind asking this question"),
        answer: z
          .string()
          .describe(
            "How to answer this question, what points to cover, what approach to take etc.",
          ),
      }),
    )
    .describe(
      "Behavioral questions that can be asked in the interview along with their intention and how to answer them",
    ),
  skillGaps: z
    .array(
      z.object({
        skill: z.string().describe("The skill which the candidate is lacking"),
        severity: z
          .enum(["low", "medium", "high"])
          .describe(
            "The severity of this skill gap, i.e. how important is this skill for the job and how much it can impact the candidate's chances",
          ),
      }),
    )
    .describe(
      "List of skill gaps in the candidate's profile along with their severity",
    ),
  preparationPlan: z
    .array(
      z.object({
        day: z
          .number()
          .describe("The day number in the preparation plan, starting from 1"),
        focus: z
          .string()
          .describe(
            "The main focus of this day in the preparation plan, e.g. data structures, system design, mock interviews etc.",
          ),
        tasks: z
          .array(z.string())
          .describe(
            "List of tasks to be done on this day to follow the preparation plan, e.g. read a specific book or article, solve a set of problems, watch a video etc.",
          ),
      }),
    )
    .describe(
      "A day-wise preparation plan for the candidate to follow in order to prepare for the interview effectively",
    ),
  title: z
    .string()
    .describe(
      "The title of the job for which the interview report is generated",
    ),
});

//yah btata h ki ai ko kis format min data dena hai
const responseSchema = {
  type: "object",

  properties: {
    matchScore: {
      type: "number",
    },

    technicalQuestions: {
      type: "array",

      items: {
        type: "object",

        properties: {
          question: { type: "string" },
          intention: { type: "string" },
          answer: { type: "string" },
        },
      },
    },

    behavioralQuestions: {
      type: "array",

      items: {
        type: "object",

        properties: {
          question: { type: "string" },
          intention: { type: "string" },
          answer: { type: "string" },
        },
      },
    },

    skillGaps: {
      type: "array",

      items: {
        type: "object",

        properties: {
          skill: { type: "string" },

          severity: {
            type: "string",
          },
        },
      },
    },

    preparationPlan: {
      type: "array",

      items: {
        type: "object",

        properties: {
          day: { type: "number" },

          focus: { type: "string" },

          tasks: {
            type: "array",

            items: {
              type: "string",
            },
          },
        },
      },
    },

    title: {
      type: "string",
    },
  },
};

const api = new GoogleGenAI({
  apiKey: process.env.GOOGLE_GENAI_API_KEY,
});

async function generateInterviewReport({
  selfDescription,
  resume,
  jobDescription,
  userPlan
}) {

  const config = planConfig[userPlan] || planConfig.free;

//   const prompt = `
//     You are an AI interview assistant.

//     Return ONLY valid JSON.

//     Do not add markdown.
//     Do not add explanation.

//     IMPORTANT:
//     All arrays must contain proper JSON objects.

//     Do NOT flatten object properties into arrays of strings.

//     The response MUST be valid JSON.

//     IMPORTANT RULES:

//     1. Arrays must contain ONLY JSON objects.
//     2. Do NOT flatten object properties into arrays.
//     3. technicalQuestions must be an array of objects.
//     4. behavioralQuestions must be an array of objects.
//     5. skillGaps must be an array of objects.
//     6. preparationPlan must be an array of objects.
//     7. Never return arrays of strings like:
//       ["question","answer"]

//     Correct format example:

//     {
//       "matchScore": 90,

//       "technicalQuestions": [
//         {
//           "question": "Explain React hooks",
//           "intention": "Check React knowledge",
//           "answer": "Explain useState and useEffect"
//         }
//       ],

//       "behavioralQuestions": [
//         {
//           "question": "Tell me about a challenge",
//           "intention": "Check problem solving",
//           "answer": "Use STAR method"
//         }
//       ],

//       "skillGaps": [
//         {
//           "skill": "Redux",
//           "severity": "medium"
//         }
//       ],

//       "preparationPlan": [
//         {
//           "day": 1,
//           "focus": "React",
//           "tasks": [
//             "Learn hooks",
//             "Build mini project"
//           ]
//         }
//       ],

//       "title": "Frontend Developer Intern"
//     }

//     Resume:
//     ${resume}

//     Self Description:
//     ${selfDescription}

//     Job Description:
//     ${jobDescription}
// `;


const prompt = `
    You are an AI interview assistant.

    Return ONLY valid JSON.

    Do not add markdown.
    Do not add explanation.

    IMPORTANT:
    All arrays must contain proper JSON objects.

    Do NOT flatten object properties into arrays of strings.

    The response MUST be valid JSON.

    Generate the report according to the user's "${userPlan}" plan.

    PLAN REQUIREMENTS:

    - Generate EXACTLY ${config.technicalQuestions} technical interview questions.
    - Generate EXACTLY ${config.behavioralQuestions} behavioral interview questions.
    - Generate a preparation roadmap of EXACTLY ${config.roadmapDays} days.
    - Provide a ${config.skillGap} skill gap analysis.

    IMPORTANT RULES:

    1. Arrays must contain ONLY JSON objects.
    2. Do NOT flatten object properties into arrays.
    3. technicalQuestions must contain EXACTLY ${config.technicalQuestions} objects.
    4. behavioralQuestions must contain EXACTLY ${config.behavioralQuestions} objects.
    5. skillGaps must be an array of objects.
    6. preparationPlan must contain EXACTLY ${config.roadmapDays} objects.
    7. Never return arrays of strings like:
      ["question","answer"]
    8. Match score must be between 0 and 100.
    9. The response must strictly follow the JSON format below.

    Correct format example:

    {
      "matchScore": 90,

      "technicalQuestions": [
        {
          "question": "Explain React hooks",
          "intention": "Check React knowledge",
          "answer": "Explain useState and useEffect"
        }
      ],

      "behavioralQuestions": [
        {
          "question": "Tell me about a challenge",
          "intention": "Check problem solving",
          "answer": "Use STAR method"
        }
      ],

      "skillGaps": [
        {
          "skill": "Redux",
          "severity": "medium"
        }
      ],

      "preparationPlan": [
        {
          "day": 1,
          "focus": "React",
          "tasks": [
            "Learn hooks",
            "Build mini project"
          ]
        }
      ],

      "title": "Frontend Developer Intern"
    }

    Resume:
    ${resume}

    Self Description:
    ${selfDescription}

    Job Description:
    ${jobDescription}
    `;

  try {
    const response = await api.models.generateContent({
      model: "gemini-3.5-flash-lite",
      contents: prompt,
      config: {
        responseMimeType: "application/json",
        responseJsonSchema: responseSchema,
      },
    });

    const result = interviewReportSchema.parse(JSON.parse(response.text));

    return result;
  } catch (error) {
    if (error.status === 429) {
      console.log("Rate limit exceeded. Try again later.");
    }

    if (error?.status === 503) {
      throw new Error("AI_SERVER_BUSY");
    }

    console.error("Gemini Error:", error);

    return null;
  }
}

async function generateResumePdfFormat(htmlContent) {
  let browser;
  try {
    browser = await puppeteer.launch({
      headless: true,
      args: [
        "--no-sandbox",
        "--disable-setuid-sandbox",
        "--disable-dev-shm-usage",
        "--disable-gpu",
        "--single-process",
      ],
    });

    const page = await browser.newPage();
    await page.setContent(htmlContent, {
      waitUntil: "domcontentloaded",
      timeout: 30000,
    });

    const pdfBuffer = await page.pdf({
      format: "A4",
      printBackground: true,
      scale: 0.98, // Agar content thoda zyada ho toh bhi 1 page mein fit rakhega
      margin: {
        top: "12mm",
        bottom: "12mm",
        left: "12mm",
        right: "12mm",
      },
    });

    return pdfBuffer;
  } finally {
    if (browser) {
      await browser.close();
    }
  }
}

async function generateResumePdf({ resume, selfDescription, jobDescription }) {
  const resumePdfSchema = z.object({
    html: z
      .string()
      .describe(
        "The HTML content of the resume which can be converted to PDF using any library like puppeteer",
      ),
  });

  // const prompt = `Generate resume for a candidate with the following details:
  //                       Resume: ${resume}
  //                       Self Description: ${selfDescription}
  //                       Job Description: ${jobDescription}

  //                       the response should be a JSON object with a single field "html" which contains the HTML content of the resume which can be converted to PDF using any library like puppeteer.
  //                       The resume should be tailored for the given job description and should highlight the candidate's strengths and relevant experience. The HTML content should be well-formatted and structured, making it easy to read and visually appealing.
  //                       The content of resume should be not sound like it's generated by AI and should be as close as possible to a real human-written resume.
  //                       you can highlight the content using some colors or different font styles but the overall design should be simple and professional.
  //                       The content should be ATS friendly, i.e. it should be easily parsable by ATS systems without losing important information.
  //                       The resume should not be so lengthy, it should ideally be 1-2 pages long when converted to PDF. Focus on quality rather than quantity and make sure to include all the relevant information that can increase the candidate's chances of getting an interview call for the given job description.
  //                   `;

  const prompt = `Generate an ATS-friendly, single-page resume in HTML format for a candidate with the following details:
                        Resume: ${resume}
                        Self Description: ${selfDescription}
                        Job Description: ${jobDescription}

                        CRITICAL LAYOUT & LENGTH RULES (MUST FOLLOW):
                        1. STRICTLY 1 PAGE ONLY: The entire resume MUST fit cleanly onto a SINGLE A4 page. Never let content spill onto a 2nd page.
                        2. Strictly use ONLY the candidate's actual details provided in the Resume and Self Description. Do NOT invent fake companies, degrees, or metrics.
                        3. Include a <style> tag inside the HTML with these exact compact rules:
                           - * { box-sizing: border-box; margin: 0; padding: 0; }
                           - body { font-family: Arial, Helvetica, sans-serif; font-size: 9.5pt; line-height: 1.3; color: #222; }
                           - h1 { font-size: 16pt; margin-bottom: 2px; }
                           - h2 { font-size: 10.5pt; margin-top: 7px; margin-bottom: 3px; border-bottom: 1px solid #ccc; padding-bottom: 1px; text-transform: uppercase; }
                           - ul { padding-left: 14px; margin-bottom: 4px; }
                           - li { margin-bottom: 2px; }
                        4. CONTENT COMPRESSION: Keep bullet points crisp and impact-focused (max 1-2 lines per bullet, 2-3 bullets per project/role). Summarize older or less relevant details so the total word count stays around 320-400 words.
                        5. Use subtle, professional accent colors (like dark navy or slate) for headings/links while keeping the layout clean, human-written, and easily parsable by ATS systems.
                        6. Return a JSON object with a single field "html" containing the complete valid HTML document.`
    ;

  const response = await api.models.generateContent({
    model: "gemini-3-flash-preview",
    contents: prompt,
    config: {
      responseMimeType: "application/json",
      responseSchema: zodToJsonSchema(resumePdfSchema),
    },
  });

  const jsonContent = JSON.parse(response.text);

  const pdfBuffer = await generateResumePdfFormat(jsonContent.html);

  return pdfBuffer;
}

module.exports = { generateInterviewReport, generateResumePdf };
