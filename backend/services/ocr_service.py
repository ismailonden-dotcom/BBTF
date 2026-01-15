"""
İstanbul Üniversitesi BBTF - OCR Service
PDF and Word document text extraction
"""

import os
import tempfile
from typing import Optional
from pathlib import Path

try:
    from PyPDF2 import PdfReader
except ImportError:
    PdfReader = None

try:
    from docx import Document
except ImportError:
    Document = None

try:
    import pytesseract
    from pdf2image import convert_from_path
    from PIL import Image
    OCR_AVAILABLE = True
except ImportError:
    OCR_AVAILABLE = False


class OCRService:
    """Service for extracting text from PDF and Word documents"""
    
    def __init__(self):
        self.supported_extensions = ['.pdf', '.docx', '.doc']
    
    def extract_text_from_pdf(self, file_path: str) -> str:
        """Extract text from PDF file"""
        if not PdfReader:
            raise ImportError("PyPDF2 is required for PDF processing")
        
        text_content = []
        
        try:
            reader = PdfReader(file_path)
            
            for page in reader.pages:
                page_text = page.extract_text()
                if page_text:
                    text_content.append(page_text)
            
            # If no text extracted (scanned PDF), try OCR
            if not text_content and OCR_AVAILABLE:
                text_content = self._ocr_pdf(file_path)
            
        except Exception as e:
            raise Exception(f"Failed to extract text from PDF: {e}")
        
        return "\n\n".join(text_content)
    
    def _ocr_pdf(self, file_path: str) -> list:
        """OCR a scanned PDF document"""
        if not OCR_AVAILABLE:
            return []
        
        text_content = []
        
        try:
            # Convert PDF pages to images
            images = convert_from_path(file_path)
            
            for i, image in enumerate(images):
                # Perform OCR on each page
                text = pytesseract.image_to_string(image, lang='tur+eng')
                if text.strip():
                    text_content.append(text)
        
        except Exception as e:
            print(f"OCR failed: {e}")
        
        return text_content
    
    def extract_text_from_docx(self, file_path: str) -> str:
        """Extract text from Word document"""
        if not Document:
            raise ImportError("python-docx is required for Word document processing")
        
        text_content = []
        
        try:
            doc = Document(file_path)
            
            for paragraph in doc.paragraphs:
                if paragraph.text.strip():
                    text_content.append(paragraph.text)
            
            # Also extract from tables
            for table in doc.tables:
                for row in table.rows:
                    row_text = []
                    for cell in row.cells:
                        if cell.text.strip():
                            row_text.append(cell.text.strip())
                    if row_text:
                        text_content.append(" | ".join(row_text))
        
        except Exception as e:
            raise Exception(f"Failed to extract text from Word document: {e}")
        
        return "\n\n".join(text_content)
    
    def extract_text(self, file_path: str) -> str:
        """Extract text from any supported document type"""
        path = Path(file_path)
        extension = path.suffix.lower()
        
        if extension not in self.supported_extensions:
            raise ValueError(f"Unsupported file type: {extension}")
        
        if extension == '.pdf':
            return self.extract_text_from_pdf(file_path)
        elif extension in ['.docx', '.doc']:
            return self.extract_text_from_docx(file_path)
        
        return ""
    
    async def extract_text_from_upload(self, file_content: bytes, filename: str) -> str:
        """Extract text from uploaded file"""
        extension = Path(filename).suffix.lower()
        
        if extension not in self.supported_extensions:
            raise ValueError(f"Unsupported file type: {extension}")
        
        # Save to temporary file
        with tempfile.NamedTemporaryFile(delete=False, suffix=extension) as temp_file:
            temp_file.write(file_content)
            temp_path = temp_file.name
        
        try:
            text = self.extract_text(temp_path)
            return text
        finally:
            # Clean up temporary file
            if os.path.exists(temp_path):
                os.remove(temp_path)
    
    def get_text_preview(self, text: str, max_length: int = 500) -> str:
        """Get a preview of extracted text"""
        if len(text) <= max_length:
            return text
        return text[:max_length] + "..."


# Singleton instance
ocr_service = OCRService()
