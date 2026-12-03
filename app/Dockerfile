# हलकी आणि सुरक्षित Node Alpine इमेज वापरा
FROM node:18-alpine

# कंटेनरमधील वर्किंग डिरेक्टरी सेट करा
WORKDIR /usr/src/app

# आधी फक्त package.json कॉपी करा (Docker Layer Caching साठी)
COPY package*.json ./

# फक्त प्रोडक्शन पॅकेजेस इन्स्टॉल करा
RUN npm install --only=production

# उरलेला अ‍ॅप्लिकेशन कोड कॉपी करा
COPY . .

# पोर्ट 3000 उघडा
EXPOSE 3000

# अ‍ॅप्लिकेशन सुरू करा
CMD ["npm", "start"]