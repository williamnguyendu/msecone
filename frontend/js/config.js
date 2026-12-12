// THAY BẰNG URL WEB APP CỦA GOOGLE APPS SCRIPT SAU KHI DEPLOY
const API_URL = 'https://script.google.com/macros/s/AKfycbyE-72277l7Wr8QjYgPSTmzIG0J6qS15-I2MxX6SxvNPzA3ocVCL9isukxJEEh1KLXjcg/exec';
const SESSION_KEY = 'msec_portal_session';

let currentUser = null;
let currentToken = null;
let resetTargetEmail = '';
let bankList = [];
let deleteExistingFiles = { 1: false, 2: false, 3: false };

const paymentState = {
  currentPage: 1,
  totalPages: 1,
  pageSize: 20,
  searchQuery: '',
  items: [],
  selectedItem: null,
  editMode: false
};