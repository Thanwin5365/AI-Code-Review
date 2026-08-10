from fastapi import FastAPI, UploadFile, File, HTTPException
import fitz  # PyMuPDF

app = FastAPI(
    title="Alpha Data Document Processing Service",
    version="1.0.0"
)


@app.get("/")
def root():
    return {
        "service": "Alpha Data Document Processing Service",
        "status": "running"
    }


@app.post("/extract/pdf")
async def extract_pdf(file: UploadFile = File(...)):
    if file.content_type != "application/pdf":
        raise HTTPException(
            status_code=400,
            detail="Only PDF files are supported"
        )

    try:
        pdf_bytes = await file.read()

        document = fitz.open(
            stream=pdf_bytes,
            filetype="pdf"
        )

        pages = []

        for page_number, page in enumerate(document):
            page_text = page.get_text("text")

            pages.append({
                "page": page_number + 1,
                "text": page_text
            })

        full_text = "\n\n".join(
            page["text"] for page in pages
        )

        document.close()

        return {
            "success": True,
            "filename": file.filename,
            "pages": len(pages),
            "text": full_text,
            "pageData": pages
        }

    except Exception as error:
        raise HTTPException(
            status_code=500,
            detail=f"PDF extraction failed: {str(error)}"
        )