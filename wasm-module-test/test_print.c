typedef unsigned long size_t;

extern void *kw_module_alloc(size_t size);
extern void kw_module_free(const void *ptr);
extern int kw_module_print(const char *message);

int module_entry(void)
{
    char *message = (char *)kw_module_alloc(64);

    if (!message)
        return -1;

    /* "Hello from an external Wasm module!" */
    const char text[] = {
        72, 101, 108, 108, 111, 32,
        102, 114, 111, 109, 32,
        97, 110, 32,
        101, 120, 116, 101, 114, 110, 97, 108, 32,
        87, 97, 115, 109, 32,
        109, 111, 100, 117, 108, 101, 33, 0
    };

    for (unsigned int i = 0; i < sizeof(text); i++)
        message[i] = text[i];

    int result = kw_module_print(message);

    kw_module_free(message);

    return result;
}
