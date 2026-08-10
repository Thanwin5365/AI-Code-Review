import { NextResponse } from "next/server";
import { generateText } from "ai";
import { model } from "@/lib/model";

export async function POST(req: Request) {
  try {

    const {
      resume,
      history,
      answer,
      questionNumber,
    } = await req.json();
    console.log("Question Number:", questionNumber);

    let prompt = "";

    // ==========================
    // FINAL REPORT
    // ==========================

    if (questionNumber > 5) {

      prompt = `
You are a professional software engineering interviewer.

Candidate Resume:

${resume}

Interview History:

${history}

Generate a professional interview report.

Return plain text only.

Include:

Overall Performance

Technical Strengths

Technical Weaknesses

Communication Skills

Topics to Improve

Hiring Recommendation

Estimated Score out of 5

Do NOT use markdown.

Do NOT use **.
`;

    }

    // ==========================
    // QUESTIONS
    // ==========================

    else {

      prompt = `
You are a professional software engineering interviewer.

Candidate Resume:

${resume}

Interview History:

${history}

Candidate's Previous Answer:

${answer}

Generate ONLY ONE interview question.

Rules:
- This is Question ${questionNumber} of 5.
- Ask only ONE question.
- Questions must be based on the resume.
- Never repeat previous questions.
- Increase difficulty gradually.
- If the previous answer is:
"I don't know"
"skip"
"next"
"no idea"

Then simply move to another question.

Do NOT explain answers.

Do NOT coach.

Do NOT give hints.

Do NOT number the question.

Return ONLY the question text.

No markdown.

No ** symbols.
`;

    }

    const { text } = await generateText({

      model,

      prompt,

    });

    return NextResponse.json({

      reply: text,

    });

  }

  catch (error) {

    console.error(error);

    return NextResponse.json({

      reply: "Something went wrong."

    });

  }

}