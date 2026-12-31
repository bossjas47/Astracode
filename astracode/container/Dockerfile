# Agent บนคลาวด์ + Cowork (Cloudflare Containers): เครื่องแยกต่องาน รัน Agent ตัวเดียวกับแอป Desktop ในโหมดทำเองทั้งหมด
# app/ = desktop/{agent,agenttools,script,tools,localfs,android,office,…}.js (รายชื่อเต็มอยู่ใน deploy.yml) ที่ workflow คัดลอกมาก่อน build
# Cowork: ไฟล์ออฟฟิศ (docx/exceljs/pptxgenjs) · Chromium สำหรับเครื่องมือ browser และ PDF · ฟอนต์ไทย · pandas/matplotlib
# app/vskills = สกิลโอเพนซอร์สของ Anthropic (pptx/xlsx/docx/pdf/webapp-testing ฯลฯ): ต้องใช้ LibreOffice, poppler, pandoc, qpdf, tesseract + แพ็กเกจ Python ด้านล่าง
FROM node:22-slim
RUN apt-get update && apt-get install -y --no-install-recommends git python3 python3-pip python3-venv ca-certificates curl \
    chromium ffmpeg fonts-thai-tlwg fonts-noto-color-emoji python3-pandas python3-matplotlib python3-openpyxl python3-requests python3-bs4 python3-pil python3-lxml \
    libreoffice-writer-nogui libreoffice-calc-nogui libreoffice-impress-nogui poppler-utils pandoc qpdf tesseract-ocr tesseract-ocr-tha \
 && rm -rf /var/lib/apt/lists/* && ln -sf /usr/bin/python3 /usr/local/bin/python \
 && python3 -m venv --system-site-packages /opt/py && /opt/py/bin/pip install --no-cache-dir pypdf==5.1.0 pdfplumber==0.11.4 reportlab==4.2.5 defusedxml==0.7.1 python-pptx==1.0.2 python-docx==1.1.2 'markitdown[pptx,docx,xlsx,pdf]==0.1.1' pdf2image==1.17.0 pytesseract==0.3.13 playwright==1.49.1
WORKDIR /srv
COPY package.json ./
RUN npm install --omit=dev --no-audit --no-fund && npm cache clean --force
COPY app/ ./app/
COPY server.js browser.js pyexec.js shexec.js pip-keep.txt ./
ENV PATH=/opt/py/bin:$PATH WORK=/work NODE_ENV=production CHROME=/usr/bin/chromium PIP_BREAK_SYSTEM_PACKAGES=1 NODE_PATH=/srv/node_modules KYBER_CLOUD=1 PIP_CONSTRAINT=/srv/pip-keep.txt
EXPOSE 8080
CMD ["node", "server.js"]
