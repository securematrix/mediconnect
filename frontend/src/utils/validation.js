export const validatePhone = (phone) => {
    const phoneRegex = /^[0-9]{10}$/;
    return phoneRegex.test(phone);
};

export const validateName = (name) => {
    const nameRegex = /^[A-Za-z\s]{2,}$/;
    return nameRegex.test(name);
};

export const sanitizePhone = (value) => {
    return value.replace(/\D/g, '').substring(0, 10);
};

export const sanitizeName = (value) => {
    return value.replace(/[^A-Za-z\s]/g, '');
};

export const PHONE_ERROR_MESSAGE = "Enter a valid 10-digit phone number";
export const NAME_ERROR_MESSAGE = "Name should contain only letters";
