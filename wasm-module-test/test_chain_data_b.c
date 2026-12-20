typedef unsigned int uint32_t;

extern volatile uint32_t shared_counter
    __attribute__((visibility("default")));

uint32_t b_increment(uint32_t amount)
{
    shared_counter += amount;
    return shared_counter;
}

uint32_t b_get_counter(void)
{
    return shared_counter;
}
