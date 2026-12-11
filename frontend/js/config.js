// THAY BẰNG URL WEB APP CỦA GOOGLE APPS SCRIPT SAU KHI DEPLOY
const API_URL = 'https://script.google.com/macros/s/AKfycbz_mOIwsiCVwP3-NQPRw_MVlg1Irxn6od_57Foy4q7Xg9gLcp7WUuQcnyc8EegG6MER5Q/exec';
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