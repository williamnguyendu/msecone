// THAY BẰNG URL WEB APP CỦA GOOGLE APPS SCRIPT SAU KHI DEPLOY
const API_URL = 'https://script.google.com/macros/s/AKfycbwXiW-bhSYXiUpx6VQCK7sbczC7Mctt3zmjkH6u54OeG3FwB05j23j7yoBmMrhFXbNMQA/exec';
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