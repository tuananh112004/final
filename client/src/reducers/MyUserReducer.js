import cookie from 'react-cookies'

const MyUserReducer = (current, action) => {
    switch (action.type) {
        case 'login':
            return action.payload;
        case 'logout':
            // Server sets cookie name 'tokenUser' on successful login — remove same cookie on logout
            cookie.remove('tokenUser');
            return null;
    }

    return current;
}

export default MyUserReducer;