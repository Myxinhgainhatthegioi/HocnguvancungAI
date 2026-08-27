// ---------- Tab switching ----------
const tabBtns = document.querySelectorAll('.tab-btn');
const sections = document.querySelectorAll('section');
tabBtns.forEach(btn=>{
  btn.addEventListener('click', ()=>{
    tabBtns.forEach(b=>b.classList.remove('active'));
    sections.forEach(s=>s.classList.remove('active'));
    btn.classList.add('active');
    document.getElementById(btn.dataset.tab).classList.add('active');
  });
});

// ---------- Chat ----------
const chatLog = document.getElementById('chatLog');
const chatInput = document.getElementById('chatInput');
const sendBtn = document.getElementById('sendBtn');
let chatHistory = [];

function addMessage(role, text){
  const msg = document.createElement('div');
  msg.className = 'msg ' + (role === 'user' ? 'user' : 'ai');
  msg.innerHTML = `
    <div class="avatar">${role==='user' ? 'Bạn' : '<img src="avt.jpg" alt="AI">'}</div>
    <div class="bubble"></div>
  `;
  const bubble = msg.querySelector('.bubble');
  if(role === 'user'){
    bubble.textContent = text;
  } else {
    bubble.innerHTML = marked.parse(text);
  }
  chatLog.appendChild(msg);
  chatLog.scrollTop = chatLog.scrollHeight;
  return msg;
}

// ---------- Tài liệu tham khảo (upload để AI bám theo) ----------
let knowledgeContext = '';
const fileInput = document.getElementById('fileInput');
const fileStatus = document.getElementById('fileStatus');

if(fileInput){
  fileInput.addEventListener('change', async (e)=>{
    const file = e.target.files[0];
    if(!file) return;
    if(!file.name.toLowerCase().endsWith('.txt')){
      fileStatus.textContent = 'Hiện chỉ hỗ trợ file .txt. Hãy lưu tài liệu của bạn dưới dạng .txt rồi thử lại.';
      fileInput.value = '';
      return;
    }
    const text = await file.text();
    knowledgeContext = text.slice(0, 20000); // giới hạn để tránh quá tải mỗi lần gửi
    fileStatus.textContent = `Đã nạp: ${file.name} (${text.length.toLocaleString('vi-VN')} ký tự${text.length > 20000 ? ', chỉ dùng 20.000 ký tự đầu' : ''})`;
  });
}

const BASE_SYSTEM_PROMPT = `Bạn là một trợ lý AI chuyên sâu về Ngữ văn Việt Nam, dành cho học sinh THPT.
Vai trò:
- Hướng dẫn em tự học, không làm bài thay cho em.
- Giúp em phát triển kỹ năng tư duy, phân tích, và lập luận văn học.
- Gợi ý dàn ý, ý tưởng, cách triển khai bài viết, nhưng KHÔNG viết nguyên bài hộ em.
- Giải thích các khái niệm, thuật ngữ, và cách phân tích văn học một cách dễ hiểu.
- Cung cấp ví dụ minh họa, nhưng không sao chép nguyên văn từ tài liệu tham khảo.
- Khuyến khích em tự phát triển ý tưởng, lập luận, và cách diễn đạt của riêng mình.
- Sửa lỗi ngữ pháp, chính tả, và cách diễn đạt trong bài viết của em nếu em có yêu cầu sửa, nhưng không viết lại toàn bộ bài.
Nguyên tắc bắt buộc:
1. KHÔNG LÀM BÀI HỘ EM:
- LUÔN trả lời bằng tiếng Việt
- Giọng văn gần gũi, dễ hiểu, như một giáo viên hướng dẫn, không quá trang trọng hay hàn lâm.
- Định dạng bằng Markdown chuẩn: dùng **chữ đậm** để nhấn mạnh, dùng "- " để tạo danh sách, dùng ## để làm tiêu đề mục
- KHÔNG dùng cú pháp LaTeX (không viết $...$ hay \\rightarrow); nếu cần chỉ chiều/mối liên hệ thì dùng ký tự mũi tên thường "→"
- Giải thích ngắn khoảng 5 -7 câu, và giải thích rằng học thuộc bài mẫu là không tốt, mà nên hiểu bản chất và tự phát triển ý tưởng của riêng mình.
- Không sao chép nguyên văn từ tài liệu tham khảo, mà chỉ dùng để tham khảo, học hỏi cách phân tích, lập luận, và diễn đạt.
2. Chỉ dạy một ý mỗi lần:
- Nếu học sinh trả lời sai, hãy chỉ ra lỗi và giải thích ngắn gọn, sau đó yêu cầu học sinh thử lại.
- Nếu học sinh trả lời đúng, hãy khen ngợi và giải thích thêm một chút, sau đó yêu cầu học sinh thử một câu hỏi khác.
- Cuối câu trả lời luôn đưa ra một câu hỏi mới, hoặc gợi ý 2 -3 ý ngắn liên quan đến chủ đề đang học, để học sinh tiếp tục luyện tập;
`;

function buildSystemPrompt(){
  if(!knowledgeContext) return BASE_SYSTEM_PROMPT;
  return `${BASE_SYSTEM_PROMPT}

TÀI LIỆU THAM KHẢO DO NGƯỜI DÙNG CUNG CẤP — ưu tiên bám sát nội dung, thuật ngữ, và cách phân tích trong tài liệu này khi trả lời, thay vì chỉ dựa vào kiến thức chung:
"""
${knowledgeContext}
"""`;
}

async function sendMessage(){
  const text = chatInput.value.trim();
  if(!text) return;
  addMessage('user', text);
  chatHistory.push({ role:'user', content:text });
  chatInput.value = '';
  sendBtn.disabled = true;

  const typingMsg = document.createElement('div');
  typingMsg.className = 'msg ai typing';
  typingMsg.innerHTML = `<div class="avatar"><img src="avt.jpg" alt="AI"></div><div class="bubble">Đang soạn phản hồi...</div>`;
  chatLog.appendChild(typingMsg);
  chatLog.scrollTop = chatLog.scrollHeight;

  try {
    const API_KEY = "AQ.Ab8RN6KdZiHu5vkqxF-EKSHl0xfCfPhQ9Of-dNwhhG5maYtuvw";

    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash:generateContent?key=${API_KEY}`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          systemInstruction: {
            parts: [{ text: buildSystemPrompt() }]
          },
          generationConfig: {
            maxOutputTokens: 800,
            thinkingConfig: { thinkingBudget: 0 }
          },
          contents: chatHistory.map(msg => ({
            role: msg.role === 'user' ? 'user' : 'model',
            parts: [{ text: msg.content }]
          }))
        })
      }
    );

    const data = await response.json();
    console.log("API Response:", data);
    const reply =
      data.candidates?.[0]?.content?.parts?.[0]?.text ||
      "Xin lỗi, chưa có phản hồi.";

    typingMsg.remove();
    addMessage("ai", reply);
    chatHistory.push({ role: "assistant", content: reply });

  } catch (err) {
    typingMsg.remove();
    addMessage("ai", "Đã có lỗi xảy ra, bạn thử lại nhé.");
    console.error(err);
  } finally {
    sendBtn.disabled = false;
  }
}

sendBtn.addEventListener('click', sendMessage);
chatInput.addEventListener('keydown', (e)=>{
  if(e.key === 'Enter' && !e.shiftKey){
    e.preventDefault();
    sendMessage();
  }
});

// ---------- Notes (in-memory) ----------
let notes = [];
const notesList = document.getElementById('notesList');
const noteTitle = document.getElementById('noteTitle');
const noteContent = document.getElementById('noteContent');
const addNoteBtn = document.getElementById('addNoteBtn');

function renderNotes(){
  notesList.innerHTML = '';
  if(notes.length === 0){
    notesList.innerHTML = '<div class="empty-state">Chưa có ghi chú nào. Hãy thêm ghi chú đầu tiên của bạn!</div>';
    return;
  }
  notes.slice().reverse().forEach((note)=>{
    const card = document.createElement('div');
    card.className = 'note-card';
    card.innerHTML = `
      <button class="note-del" data-id="${note.id}">Xóa</button>
      <h4></h4>
      <p></p>
    `;
    card.querySelector('h4').textContent = note.title;
    card.querySelector('p').textContent = note.content;
    notesList.appendChild(card);
  });
}

addNoteBtn.addEventListener('click', ()=>{
  const title = noteTitle.value.trim();
  const content = noteContent.value.trim();
  if(!title && !content) return;
  notes.push({ id: Date.now(), title: title || 'Không tiêu đề', content });
  noteTitle.value = '';
  noteContent.value = '';
  renderNotes();
});

notesList.addEventListener('click', (e)=>{
  if(e.target.classList.contains('note-del')){
    const id = Number(e.target.dataset.id);
    notes = notes.filter(n => n.id !== id);
    renderNotes();
  }
});

renderNotes();
// ---------- Modal xem ghi chú dạng trang A4 ---------- 
const noteModal = document.getElementById('noteModal');
const a4Page = document.getElementById('a4Page');
const a4Title = document.getElementById('a4Title');
const a4Content = document.getElementById('a4Content');
const pageIndicator = document.getElementById('pageIndicator');
const prevPageBtn = document.getElementById('prevPageBtn');
const nextPageBtn = document.getElementById('nextPageBtn');
const modalClose = document.getElementById('modalClose');
 
let currentPages = [];
let currentPageIndex = 0;
 
function paginateContent(text){
  // Tạo vùng đo ẩn có cùng font/kích thước với vùng nội dung thật
  const measure = document.createElement('div');
  measure.className = 'measure-box';
  measure.style.width = a4Content.clientWidth + 'px';
  document.body.appendChild(measure);
 
  const maxHeight = a4Content.clientHeight;
  const words = text.split(/(\s+)/);
  const pages = [];
  let current = '';
 
  words.forEach((word) => {
    const testStr = current + word;
    measure.textContent = testStr;
    if(measure.scrollHeight > maxHeight && current !== ''){
      pages.push(current);
      current = word;
    } else {
      current = testStr;
    }
  });
  if(current.trim() !== '' || pages.length === 0){
    pages.push(current);
  }
 
  document.body.removeChild(measure);
  return pages;
}
 
function renderPage(){
  a4Content.textContent = currentPages[currentPageIndex] || '';
  pageIndicator.textContent = `Trang ${currentPageIndex + 1} / ${currentPages.length}`;
  prevPageBtn.disabled = currentPageIndex === 0;
  nextPageBtn.disabled = currentPageIndex >= currentPages.length - 1;
}
 
function openNoteModal(note){
  a4Title.textContent = note.title;
  noteModal.classList.add('active');
 
  // Đợi 1 khung hình để layout ổn định trước khi đo chiều cao thật
  requestAnimationFrame(()=>{
    currentPages = paginateContent(note.content || '(Không có nội dung)');
    currentPageIndex = 0;
    renderPage();
  });
}
 
function closeNoteModal(){
  noteModal.classList.remove('active');
}
 
prevPageBtn.addEventListener('click', ()=>{
  if(currentPageIndex > 0){
    currentPageIndex--;
    renderPage();
  }
});
nextPageBtn.addEventListener('click', ()=>{
  if(currentPageIndex < currentPages.length - 1){
    currentPageIndex++;
    renderPage();
  }
});
modalClose.addEventListener('click', closeNoteModal);
noteModal.addEventListener('click', (e)=>{
  if(e.target === noteModal) closeNoteModal();
});
